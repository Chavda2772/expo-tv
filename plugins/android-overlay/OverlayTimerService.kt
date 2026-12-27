package __PACKAGE_NAME__.overlay

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.SystemClock
import android.provider.Settings
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextView
import androidx.core.app.NotificationCompat
import kotlin.math.ceil
import kotlin.math.max
import kotlin.math.min

/**
 * Foreground service hosting a non-focusable, non-touchable floating countdown overlay
 * (SYSTEM_ALERT_WINDOW) over other Android TV apps while PlayArena runs in the background.
 *
 * NOTE: This overlays other Android TV apps only. External console HDMI inputs are separate
 * hardware video sources and cannot be overlaid by a standard Android service.
 */
class OverlayTimerService : Service() {

  companion object {
    const val ACTION_START_OR_UPDATE = "com.playarena.tvagent.overlay.START_OR_UPDATE"
    const val ACTION_STOP = "com.playarena.tvagent.overlay.STOP"

    const val EXTRA_RESOURCE_NAME = "resourceName"
    const val EXTRA_SESSION_LABEL = "sessionLabel"
    const val EXTRA_POSITION = "position"
    const val EXTRA_ENDS_AT_MS = "endsAtMs"
    const val EXTRA_SERVER_TIME_MS = "serverTimeMs"
    const val EXTRA_REMAINING_SECONDS = "remainingSeconds"
    const val EXTRA_TOTAL_DURATION_SECONDS = "totalDurationSeconds"
    const val EXTRA_WARNING_THRESHOLD_SECONDS = "warningThresholdSeconds"
    const val EXTRA_PAUSED = "paused"
    const val EXTRA_OFFLINE = "offline"
    const val EXTRA_BRING_TO_FRONT_ON_EXPIRY = "bringToFrontOnExpiry"

    private const val CHANNEL_ID = "playarena_overlay_timer"
    private const val NOTIFICATION_ID = 4107

    @Volatile
    var isRunning: Boolean = false
      private set
  }

  private val mainHandler = Handler(Looper.getMainLooper())
  private var windowManager: WindowManager? = null
  private var overlayRoot: LinearLayout? = null
  private var cardDrawable: GradientDrawable? = null
  private var liveDotDrawable: GradientDrawable? = null
  private var stationTextView: TextView? = null
  private var timerTextView: TextView? = null
  private var labelTextView: TextView? = null
  private var statusTextView: TextView? = null
  private var progressFillView: View? = null
  private var progressTrackView: FrameLayout? = null

  // Authoritative state synced from JS and ticked locally with monotonic clock
  private var resourceName: String = "PlayArena"
  private var sessionLabel: String = ""
  private var position: String = "top-right"
  private var endsAtMs: Long = 0L
  private var serverTimeMs: Long = 0L
  private var monotonicAnchorMs: Long = 0L
  private var frozenRemainingSeconds: Long = 0L
  private var totalDurationSeconds: Long = 0L
  private var warningThresholdSeconds: Long = 300L
  private var isPaused: Boolean = false
  private var isOffline: Boolean = false
  private var bringToFrontOnExpiry: Boolean = true
  private var launchedExpiryOnce: Boolean = false
  private var lastNotifiedSecond: Long = -1L

  private val tickRunnable = object : Runnable {
    override fun run() {
      if (!isRunning) return
      renderCurrentState()
      mainHandler.postDelayed(this, 1000L)
    }
  }

  override fun onCreate() {
    super.onCreate()
    windowManager = getSystemService(Context.WINDOW_SERVICE) as? WindowManager
    createNotificationChannel()
    isRunning = true
  }

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    if (intent?.action == ACTION_STOP) {
      stopSelf()
      return START_NOT_STICKY
    }

    if (intent != null) {
      applyIntentState(intent)
    }

    startAsForeground(buildNotification("Starting session timer..."))

    if (canDrawOverlay()) {
      ensureOverlayView()
      updateOverlayLayoutParams()
      renderCurrentState()
      mainHandler.removeCallbacks(tickRunnable)
      mainHandler.post(tickRunnable)
    } else {
      removeOverlayView()
    }

    return START_STICKY
  }

  override fun onDestroy() {
    isRunning = false
    mainHandler.removeCallbacks(tickRunnable)
    removeOverlayView()
    super.onDestroy()
  }

  override fun onBind(intent: Intent?): IBinder? = null

  private fun canDrawOverlay(): Boolean {
    return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
      Settings.canDrawOverlays(this)
    } else {
      true
    }
  }

  private fun applyIntentState(intent: Intent) {
    resourceName = intent.getStringExtra(EXTRA_RESOURCE_NAME)?.ifBlank { "PlayArena" } ?: resourceName
    sessionLabel = intent.getStringExtra(EXTRA_SESSION_LABEL) ?: ""
    position = intent.getStringExtra(EXTRA_POSITION) ?: "top-right"
    endsAtMs = intent.getLongExtra(EXTRA_ENDS_AT_MS, 0L)
    serverTimeMs = intent.getLongExtra(EXTRA_SERVER_TIME_MS, System.currentTimeMillis())
    monotonicAnchorMs = SystemClock.elapsedRealtime()
    frozenRemainingSeconds = max(0L, intent.getLongExtra(EXTRA_REMAINING_SECONDS, 0L))
    totalDurationSeconds = max(0L, intent.getLongExtra(EXTRA_TOTAL_DURATION_SECONDS, 0L))
    warningThresholdSeconds = max(1L, intent.getLongExtra(EXTRA_WARNING_THRESHOLD_SECONDS, 300L))
    isPaused = intent.getBooleanExtra(EXTRA_PAUSED, false)
    isOffline = intent.getBooleanExtra(EXTRA_OFFLINE, false)
    bringToFrontOnExpiry = intent.getBooleanExtra(EXTRA_BRING_TO_FRONT_ON_EXPIRY, true)

    val remaining = computeRemainingSeconds()
    if (remaining > 0L) {
      launchedExpiryOnce = false
    }
  }

  private fun computeRemainingSeconds(): Long {
    if (isPaused) {
      return max(0L, frozenRemainingSeconds)
    }
    if (endsAtMs <= 0L) {
      return max(0L, frozenRemainingSeconds)
    }
    val elapsedMs = max(0L, SystemClock.elapsedRealtime() - monotonicAnchorMs)
    val estimatedNowMs = serverTimeMs + elapsedMs
    val diffMs = endsAtMs - estimatedNowMs
    return if (diffMs <= 0L) 0L else ceil(diffMs / 1000.0).toLong()
  }

  private fun renderCurrentState() {
    val remaining = computeRemainingSeconds()
    val isExpired = !isPaused && remaining <= 0L
    val isEndingSoon = !isPaused && !isExpired && remaining <= warningThresholdSeconds

    val accentColor = when {
      isExpired -> Color.parseColor("#EF4444")
      isPaused || isEndingSoon -> Color.parseColor("#F59E0B")
      else -> Color.parseColor("#00E5FF")
    }
    val borderColor = when {
      isExpired -> Color.parseColor("#88EF4444")
      isPaused || isEndingSoon -> Color.parseColor("#88F59E0B")
      else -> Color.parseColor("#7700E5FF")
    }

    cardDrawable?.setStroke(dp(2), borderColor)
    liveDotDrawable?.setColor(accentColor)

    stationTextView?.text = resourceName.uppercase()
    timerTextView?.text = formatCountdown(remaining)
    timerTextView?.setTextColor(
      if (isExpired) Color.parseColor("#FCA5A5")
      else if (isEndingSoon || isPaused) Color.parseColor("#FCD34D")
      else Color.parseColor("#F8FAFC")
    )

    if (sessionLabel.isNotBlank()) {
      labelTextView?.text = sessionLabel
      labelTextView?.visibility = View.VISIBLE
    } else {
      labelTextView?.visibility = View.GONE
    }

    val statusText = when {
      isExpired -> "TIME'S UP — RETURN TO PLAYARENA"
      isPaused -> if (isOffline) "PAUSED • OFFLINE" else "PAUSED BY STAFF"
      isEndingSoon -> if (isOffline) "ENDING SOON • OFFLINE" else "ENDING SOON — ASK STAFF TO EXTEND"
      isOffline -> "OFFLINE • LOCAL TIMER"
      else -> ""
    }
    if (statusText.isNotEmpty()) {
      statusTextView?.text = statusText
      statusTextView?.setTextColor(accentColor)
      statusTextView?.visibility = View.VISIBLE
    } else {
      statusTextView?.visibility = View.GONE
    }

    val progressTrack = progressTrackView
    val progressFill = progressFillView
    if (progressTrack != null && progressFill != null) {
      val ratio = if (totalDurationSeconds > 0L) {
        min(1.0, max(0.0, remaining.toDouble() / totalDurationSeconds.toDouble()))
      } else {
        if (isExpired) 0.0 else 1.0
      }
      val trackWidth = progressTrack.width.takeIf { it > 0 } ?: dp(216)
      val params = progressFill.layoutParams
      params.width = (trackWidth * ratio).toInt()
      progressFill.layoutParams = params
      progressFill.setBackgroundColor(accentColor)
    }

    if (remaining != lastNotifiedSecond && (remaining % 5L == 0L || remaining <= 15L || isExpired)) {
      lastNotifiedSecond = remaining
      val notifText = when {
        isExpired -> "$resourceName — Time's up"
        isPaused -> "$resourceName — Paused (${formatCountdown(remaining)})"
        else -> "$resourceName — ${formatCountdown(remaining)} remaining"
      }
      val nm = getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
      nm?.notify(NOTIFICATION_ID, buildNotification(notifText))
    }

    if (isExpired && bringToFrontOnExpiry && !launchedExpiryOnce && canDrawOverlay()) {
      launchedExpiryOnce = true
      bringAppToFront()
    }
  }

  private fun bringAppToFront() {
    try {
      val launchIntent = packageManager.getLaunchIntentForPackage(packageName) ?: return
      launchIntent.addFlags(
        Intent.FLAG_ACTIVITY_NEW_TASK or
          Intent.FLAG_ACTIVITY_SINGLE_TOP or
          Intent.FLAG_ACTIVITY_REORDER_TO_FRONT
      )
      startActivity(launchIntent)
    } catch (_: Exception) {
      // Safe no-op if OS blocks activity launch
    }
  }

  private fun ensureOverlayView() {
    if (overlayRoot != null) return
    val wm = windowManager ?: return

    val bg = GradientDrawable().apply {
      shape = GradientDrawable.RECTANGLE
      cornerRadius = dp(14).toFloat()
      setColor(Color.parseColor("#E6060A13"))
      setStroke(dp(2), Color.parseColor("#7700E5FF"))
    }
    cardDrawable = bg

    val root = LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      background = bg
      setPadding(dp(16), dp(12), dp(16), dp(12))
      minimumWidth = dp(240)
      elevation = dp(10).toFloat()
    }

    val header = LinearLayout(this).apply {
      orientation = LinearLayout.HORIZONTAL
      gravity = Gravity.CENTER_VERTICAL
    }

    val stationTv = TextView(this).apply {
      setTextColor(Color.parseColor("#A3B3CC"))
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
      typeface = Typeface.DEFAULT_BOLD
      letterSpacing = 0.12f
      layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
      maxLines = 1
    }
    stationTextView = stationTv

    val dotDrawable = GradientDrawable().apply {
      shape = GradientDrawable.OVAL
      setColor(Color.parseColor("#00E5FF"))
    }
    liveDotDrawable = dotDrawable

    val dotView = View(this).apply {
      background = dotDrawable
      layoutParams = LinearLayout.LayoutParams(dp(8), dp(8))
    }

    header.addView(stationTv)
    header.addView(dotView)
    root.addView(header)

    val timerTv = TextView(this).apply {
      setTextColor(Color.parseColor("#F8FAFC"))
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 34f)
      typeface = Typeface.create("sans-serif", Typeface.BOLD)
      fontFeatureSettings = "tnum"
      setPadding(0, dp(2), 0, 0)
    }
    timerTextView = timerTv
    root.addView(timerTv)

    val labelTv = TextView(this).apply {
      setTextColor(Color.parseColor("#94A3B8"))
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
      maxLines = 1
      visibility = View.GONE
    }
    labelTextView = labelTv
    root.addView(labelTv)

    val track = FrameLayout(this).apply {
      setBackgroundColor(Color.parseColor("#3394A3B8"))
      layoutParams = LinearLayout.LayoutParams(
        LinearLayout.LayoutParams.MATCH_PARENT,
        dp(4)
      ).apply {
        topMargin = dp(8)
      }
    }
    progressTrackView = track

    val fill = View(this).apply {
      setBackgroundColor(Color.parseColor("#00E5FF"))
      layoutParams = FrameLayout.LayoutParams(0, FrameLayout.LayoutParams.MATCH_PARENT)
    }
    progressFillView = fill
    track.addView(fill)
    root.addView(track)

    val statusTv = TextView(this).apply {
      setTextColor(Color.parseColor("#F59E0B"))
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 10f)
      typeface = Typeface.DEFAULT_BOLD
      setPadding(0, dp(6), 0, 0)
      visibility = View.GONE
    }
    statusTextView = statusTv
    root.addView(statusTv)

    try {
      wm.addView(root, createLayoutParams())
      overlayRoot = root
    } catch (_: Exception) {
      overlayRoot = null
    }
  }

  private fun updateOverlayLayoutParams() {
    val view = overlayRoot ?: return
    val wm = windowManager ?: return
    try {
      wm.updateViewLayout(view, createLayoutParams())
    } catch (_: Exception) {
      // Ignore layout update error if detached
    }
  }

  private fun removeOverlayView() {
    val view = overlayRoot ?: return
    overlayRoot = null
    try {
      windowManager?.removeView(view)
    } catch (_: Exception) {
      // Ignore if already removed
    }
  }

  private fun createLayoutParams(): WindowManager.LayoutParams {
    val type = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
    } else {
      @Suppress("DEPRECATION")
      WindowManager.LayoutParams.TYPE_PHONE
    }

    val flags = WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
      WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE or
      WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN or
      WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS

    val gravity = when (position) {
      "top-left" -> Gravity.TOP or Gravity.START
      "bottom-left" -> Gravity.BOTTOM or Gravity.START
      "bottom-right" -> Gravity.BOTTOM or Gravity.END
      else -> Gravity.TOP or Gravity.END
    }

    return WindowManager.LayoutParams(
      WindowManager.LayoutParams.WRAP_CONTENT,
      WindowManager.LayoutParams.WRAP_CONTENT,
      type,
      flags,
      PixelFormat.TRANSLUCENT
    ).apply {
      this.gravity = gravity
      x = dp(28)
      y = dp(22)
    }
  }

  private fun startAsForeground(notification: Notification) {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
      startForeground(
        NOTIFICATION_ID,
        notification,
        ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE
      )
    } else {
      startForeground(NOTIFICATION_ID, notification)
    }
  }

  private fun createNotificationChannel() {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      val channel = NotificationChannel(
        CHANNEL_ID,
        "PlayArena Session Timer",
        NotificationManager.IMPORTANCE_LOW
      ).apply {
        description = "Keeps the active PlayArena station timer visible over other TV apps."
        setShowBadge(false)
      }
      val nm = getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
      nm?.createNotificationChannel(channel)
    }
  }

  private fun buildNotification(text: String): Notification {
    val launchIntent = packageManager.getLaunchIntentForPackage(packageName)
    val piFlags = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
      PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
    } else {
      PendingIntent.FLAG_UPDATE_CURRENT
    }
    val pendingIntent = launchIntent?.let {
      PendingIntent.getActivity(this, 0, it, piFlags)
    }

    return NotificationCompat.Builder(this, CHANNEL_ID)
      .setSmallIcon(applicationInfo.icon)
      .setContentTitle("PlayArena TV Agent")
      .setContentText(text)
      .setOngoing(true)
      .setOnlyAlertOnce(true)
      .setPriority(NotificationCompat.PRIORITY_LOW)
      .setContentIntent(pendingIntent)
      .build()
  }

  private fun formatCountdown(totalSeconds: Long): String {
    val safe = max(0L, totalSeconds)
    val hours = safe / 3600L
    val minutes = (safe % 3600L) / 60L
    val seconds = safe % 60L
    return if (hours > 0L) {
      String.format("%02d:%02d:%02d", hours, minutes, seconds)
    } else {
      String.format("%02d:%02d", minutes, seconds)
    }
  }

  private fun dp(value: Int): Int {
    return TypedValue.applyDimension(
      TypedValue.COMPLEX_UNIT_DIP,
      value.toFloat(),
      resources.displayMetrics
    ).toInt()
  }
}

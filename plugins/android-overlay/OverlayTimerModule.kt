package __PACKAGE_NAME__.overlay

import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.ReadableMap

class OverlayTimerModule(private val reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {

  override fun getName(): String = "OverlayTimerModule"

  @ReactMethod
  fun canDrawOverlays(promise: Promise) {
    val allowed = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
      Settings.canDrawOverlays(reactContext)
    } else {
      true
    }
    promise.resolve(allowed)
  }

  @ReactMethod
  fun isRunning(promise: Promise) {
    promise.resolve(OverlayTimerService.isRunning)
  }

  @ReactMethod
  fun openOverlaySettings(promise: Promise) {
    try {
      val pkgUri = Uri.parse("package:${reactContext.packageName}")
      val overlayIntent = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
        Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, pkgUri).apply {
          addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
      } else {
        Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, pkgUri).apply {
          addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
      }

      if (overlayIntent.resolveActivity(reactContext.packageManager) != null) {
        reactContext.startActivity(overlayIntent)
        promise.resolve(true)
        return
      }

      // Some Android TV builds omit the overlay settings screen; fall back to app details
      val fallbackIntent = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, pkgUri).apply {
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      }
      reactContext.startActivity(fallbackIntent)
      promise.resolve(true)
    } catch (e: Exception) {
      promise.reject("OVERLAY_SETTINGS_ERROR", e.message ?: "Unable to open overlay settings", e)
    }
  }

  @ReactMethod
  fun startOrUpdateOverlay(payload: ReadableMap, promise: Promise) {
    try {
      val intent = Intent(reactContext, OverlayTimerService::class.java).apply {
        action = OverlayTimerService.ACTION_START_OR_UPDATE
        if (payload.hasKey("resourceName") && !payload.isNull("resourceName")) {
          putExtra(OverlayTimerService.EXTRA_RESOURCE_NAME, payload.getString("resourceName"))
        }
        if (payload.hasKey("sessionLabel") && !payload.isNull("sessionLabel")) {
          putExtra(OverlayTimerService.EXTRA_SESSION_LABEL, payload.getString("sessionLabel"))
        }
        if (payload.hasKey("position") && !payload.isNull("position")) {
          putExtra(OverlayTimerService.EXTRA_POSITION, payload.getString("position"))
        }
        if (payload.hasKey("endsAtMs") && !payload.isNull("endsAtMs")) {
          putExtra(OverlayTimerService.EXTRA_ENDS_AT_MS, payload.getDouble("endsAtMs").toLong())
        }
        if (payload.hasKey("serverTimeMs") && !payload.isNull("serverTimeMs")) {
          putExtra(
            OverlayTimerService.EXTRA_SERVER_TIME_MS,
            payload.getDouble("serverTimeMs").toLong()
          )
        }
        if (payload.hasKey("remainingSeconds") && !payload.isNull("remainingSeconds")) {
          putExtra(
            OverlayTimerService.EXTRA_REMAINING_SECONDS,
            payload.getDouble("remainingSeconds").toLong()
          )
        }
        if (payload.hasKey("totalDurationSeconds") && !payload.isNull("totalDurationSeconds")) {
          putExtra(
            OverlayTimerService.EXTRA_TOTAL_DURATION_SECONDS,
            payload.getDouble("totalDurationSeconds").toLong()
          )
        }
        if (payload.hasKey("warningThresholdSeconds") && !payload.isNull("warningThresholdSeconds")) {
          putExtra(
            OverlayTimerService.EXTRA_WARNING_THRESHOLD_SECONDS,
            payload.getDouble("warningThresholdSeconds").toLong()
          )
        }
        if (payload.hasKey("paused") && !payload.isNull("paused")) {
          putExtra(OverlayTimerService.EXTRA_PAUSED, payload.getBoolean("paused"))
        }
        if (payload.hasKey("offline") && !payload.isNull("offline")) {
          putExtra(OverlayTimerService.EXTRA_OFFLINE, payload.getBoolean("offline"))
        }
        if (payload.hasKey("bringToFrontOnExpiry") && !payload.isNull("bringToFrontOnExpiry")) {
          putExtra(
            OverlayTimerService.EXTRA_BRING_TO_FRONT_ON_EXPIRY,
            payload.getBoolean("bringToFrontOnExpiry")
          )
        }
      }

      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        reactContext.startForegroundService(intent)
      } else {
        reactContext.startService(intent)
      }
      promise.resolve(true)
    } catch (e: Exception) {
      promise.reject("OVERLAY_START_ERROR", e.message ?: "Unable to start overlay service", e)
    }
  }

  @ReactMethod
  fun stopOverlay(promise: Promise) {
    try {
      val intent = Intent(reactContext, OverlayTimerService::class.java).apply {
        action = OverlayTimerService.ACTION_STOP
      }
      reactContext.stopService(intent)
      promise.resolve(true)
    } catch (e: Exception) {
      promise.reject("OVERLAY_STOP_ERROR", e.message ?: "Unable to stop overlay service", e)
    }
  }
}

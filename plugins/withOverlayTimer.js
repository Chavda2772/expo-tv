const fs = require('fs');
const path = require('path');
const {
  withAndroidManifest,
  withDangerousMod,
  withMainApplication,
} = require('expo/config-plugins');

const SERVICE_CLASS_NAME = '.overlay.OverlayTimerService';
const REQUIRED_PERMISSIONS = [
  'android.permission.SYSTEM_ALERT_WINDOW',
  'android.permission.FOREGROUND_SERVICE',
  'android.permission.FOREGROUND_SERVICE_SPECIAL_USE',
  'android.permission.POST_NOTIFICATIONS',
  'android.permission.WAKE_LOCK',
];

function ensurePermissions(manifest) {
  const root = manifest.manifest;
  if (!root['uses-permission']) {
    root['uses-permission'] = [];
  }
  const existing = new Set(
    root['uses-permission'].map((entry) => entry?.$?.['android:name']).filter(Boolean)
  );
  for (const permission of REQUIRED_PERMISSIONS) {
    if (!existing.has(permission)) {
      root['uses-permission'].push({
        $: { 'android:name': permission },
      });
    }
  }
}

function ensureOverlayService(manifest) {
  const app = manifest.manifest.application?.[0];
  if (!app) return;
  if (!app.service) {
    app.service = [];
  }
  const alreadyPresent = app.service.some(
    (s) => s?.$?.['android:name'] === SERVICE_CLASS_NAME
  );
  if (alreadyPresent) return;

  app.service.push({
    $: {
      'android:name': SERVICE_CLASS_NAME,
      'android:enabled': 'true',
      'android:exported': 'false',
      'android:foregroundServiceType': 'specialUse',
    },
    property: [
      {
        $: {
          'android:name': 'android.app.PROPERTY_SPECIAL_USE_FGS_SUBTYPE',
          'android:value':
            'Displays the PlayArena station countdown timer over other Android TV apps while running in the background.',
        },
      },
    ],
  });
}

function copyOverlayKotlinSources(androidProjectRoot, packageName) {
  const pkgPath = packageName.replace(/\./g, path.sep);
  const targetDir = path.join(androidProjectRoot, 'app', 'src', 'main', 'java', pkgPath, 'overlay');
  fs.mkdirSync(targetDir, { recursive: true });

  const sourceDir = path.join(__dirname, 'android-overlay');
  const files = ['OverlayTimerService.kt', 'OverlayTimerModule.kt', 'OverlayTimerPackage.kt'];
  for (const file of files) {
    const content = fs
      .readFileSync(path.join(sourceDir, file), 'utf8')
      .replace(/__PACKAGE_NAME__/g, packageName);
    fs.writeFileSync(path.join(targetDir, file), content, 'utf8');
  }
}

function patchMainApplication(contents, packageName) {
  const importLine = `import ${packageName}.overlay.OverlayTimerPackage`;
  let next = contents;

  if (!next.includes(importLine)) {
    const pkgMatch = next.match(/^package\s+[^\r\n]+/m);
    if (pkgMatch) {
      next = next.replace(pkgMatch[0], `${pkgMatch[0]}\n${importLine}`);
    } else {
      next = `${importLine}\n${next}`;
    }
  }

  if (!next.includes('OverlayTimerPackage()')) {
    if (next.includes('PackageList(this).packages.apply {')) {
      next = next.replace(
        'PackageList(this).packages.apply {',
        'PackageList(this).packages.apply {\n              add(OverlayTimerPackage())'
      );
    } else if (next.includes('PackageList(this).packages')) {
      next = next.replace(
        'PackageList(this).packages',
        'PackageList(this).packages.apply { add(OverlayTimerPackage()) }'
      );
    }
  }

  return next;
}

/**
 * Expo Config Plugin configuring Android TV background foreground-service countdown overlay
 * (`SYSTEM_ALERT_WINDOW` + `FOREGROUND_SERVICE_SPECIAL_USE`).
 */
function withOverlayTimer(config) {
  const packageName = config.android?.package || 'com.playarena.tvagent';

  config = withAndroidManifest(config, (modConfig) => {
    ensurePermissions(modConfig.modResults);
    ensureOverlayService(modConfig.modResults);
    return modConfig;
  });

  config = withDangerousMod(config, [
    'android',
    (modConfig) => {
      copyOverlayKotlinSources(modConfig.modRequest.platformProjectRoot, packageName);
      return modConfig;
    },
  ]);

  config = withMainApplication(config, (modConfig) => {
    if (modConfig.modResults.language === 'kt') {
      modConfig.modResults.contents = patchMainApplication(
        modConfig.modResults.contents,
        packageName
      );
    }
    return modConfig;
  });

  return config;
}

module.exports = withOverlayTimer;

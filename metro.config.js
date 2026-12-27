const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Allow TV-specific platform overrides (e.g., *.tv.tsx, *.android.tv.tsx, *.ios.tv.tsx)
if (process.env.EXPO_TV === '1' || process.env.EXPO_TV === 'true') {
  config.resolver.sourceExts = [
    ...config.resolver.sourceExts.map((ext) => `tv.${ext}`),
    ...config.resolver.sourceExts,
  ];
}

module.exports = config;

const { getSentryExpoConfig } = require('@sentry/react-native/metro');

// Sentry's Expo config adds debug IDs to the bundle and source maps, so crash reports show the
// original code. Web replay and the feedback widget stay out of the web bundle: Dineret uses neither.
const config = getSentryExpoConfig(__dirname, {
  includeWebReplay: false,
  includeWebFeedback: false,
  optionsFile: false,
});

// Web export: package assets (Google fonts, Material Symbols, expo-router icons) go to
// dist/assets/pkgs/ instead of dist/assets/node_modules/, which Cloudflare Pages doesn't upload.
// See scripts/metro-asset-paths.js.
config.transformer.assetPlugins = [
  ...(config.transformer.assetPlugins ?? []),
  require.resolve('./scripts/metro-asset-paths.js'),
];

module.exports = config;

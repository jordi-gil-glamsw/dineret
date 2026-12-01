const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Web export: package assets (Google fonts, Material Symbols, expo-router icons) go to
// dist/assets/pkgs/ instead of dist/assets/node_modules/, which Cloudflare Pages doesn't upload.
// See scripts/metro-asset-paths.js.
config.transformer.assetPlugins = [
  ...(config.transformer.assetPlugins ?? []),
  require.resolve('./scripts/metro-asset-paths.js'),
];

module.exports = config;

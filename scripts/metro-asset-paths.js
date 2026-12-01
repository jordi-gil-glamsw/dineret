// Metro asset plugin (registered in metro.config.js).
//
// On export, assets from packages get the URL and output folder /assets/node_modules/…, and
// `wrangler pages deploy` skips every node_modules folder: on Cloudflare Pages the fonts and icons
// would fall back to index.html and silently not load. This moves them to /assets/pkgs/….
//
// It runs while bundling, so the bundles' content hashes (their file names) already include the
// new URLs and the immutable cache in public/_headers stays correct. Only the export form
// ("/assets?export_path=/assets/node_modules/…") is changed; the dev server's URLs are left alone.
module.exports = function metroAssetPaths(assetData) {
  return {
    ...assetData,
    httpServerLocation: assetData.httpServerLocation.replace(
      'export_path=/assets/node_modules/',
      'export_path=/assets/pkgs/',
    ),
  };
};

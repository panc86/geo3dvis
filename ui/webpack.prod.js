// webpack.prod.js
//
// Production environment configuration.
// This file extends webpack.common.js with settings that only
// make sense when building the final artifact for users:
//
//   - mode: "production"  → minification + tree shaking enabled
//   - devtool: false      → no source maps shipped to users
//   - no devServer        → there is no dev server in production;
//                           a real web server (e.g. Nginx) serves the files
//
// Run with: npm run build

const { merge } = require("webpack-merge");
const common = require("./webpack.common.js");

// Verify required environment variables
if (process.env.GEOSERVER_URL === undefined) {
  throw new Error(
    "GEOSERVER_URL is not defined. " +
    "Copy .env.example to .env and set the value before building."
  );
}

module.exports = merge(common, {
  mode: "production",

  // false: no source maps in the output.
  //
  // In development, source maps are essential for debugging.
  // In production, they expose your original source code structure
  // to anyone who opens DevTools — function names, file paths,
  // comments, and logic that may be business-sensitive.
  //
  // Without source maps, the bundle is minified: all variable names
  // become single letters and the entire app is one line.
  // An attacker can still read it, but the effort is much higher.
  devtool: false,

  // mode: "production" automatically enables two optimisations
  // that development mode deliberately skips for speed:
  //
  // 1. Minification (TerserPlugin):
  //    Renames variables to single letters, removes whitespace and comments.
  //    Makes the bundle smaller and faster to download.
  //
  // 2. Tree shaking:
  //    Analyses the entire import graph and removes code that is
  //    imported but never actually called. CesiumJS is very large —
  //    tree shaking can cut the bundle size significantly.
  //    This analysis is expensive, which is why dev mode skips it.
});

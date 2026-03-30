// webpack.dev.js
//
// Development environment configuration.
// This file extends webpack.common.js with settings that only
// make sense during development:
//
//   - mode: "development"  → readable output, no minification
//   - devtool              → source maps so DevTools shows your real files
//   - devServer            → the local server with hot reload
//   - devServer.proxy      → forwards /geoserver/* to the Docker container
//                            so the browser never sees a cross-origin request
//
// This file is never used for production builds.
// Run with: npm start

const { merge } = require("webpack-merge");
const common = require("./webpack.common.js");

module.exports = merge(common, {
  mode: "development",

  // source-map: Webpack generates a separate .map file.
  // The browser loads it on demand when you open DevTools.
  // Without this, all your code appears as a single minified line
  // and you cannot set breakpoints or read error stack traces.
  devtool: "source-map",

  devServer: {
    // Serve the compiled files from the dist/ directory.
    static: "./dist",

    // Open the browser automatically when the server starts.
    open: true,

    // The proxy is the key to avoiding CORS errors in development.
    //
    // Analogy: the dev server acts as a middleman (a postal forwarding
    // service). The browser sends all /geoserver/* requests to
    // localhost:8080 (the dev server). The dev server forwards them
    // to the real GeoServer container — also on localhost:8080 here,
    // but this would be http://geoserver:8080 in a real stack.
    // The browser only ever spoke to one origin, so no CORS check fires.
    //
    // Without this proxy, the browser would make a request directly
    // from http://localhost:8080 to http://localhost:8080/geoserver
    // and GeoServer would need CORS_ALLOWED_ORIGINS: "*" to respond.
    // With the proxy, GeoServer never sees a cross-origin request at all.
    proxy: [
      {
        context: ["/geoserver"],
        // Reference GEOSERVER hostname in docker compose stack
        target: process.env.GEOSERVER_PROXY_TARGET || "http://localhost:8080",

        // changeOrigin: true rewrites the Host header on the forwarded
        // request to match the target. Some servers (including GeoServer)
        // reject requests whose Host header doesn't match their own address.
        changeOrigin: true,
      },
    ],
  },
});

// webpack.common.js
//
// This file contains everything that is identical between
// development and production. Both webpack.dev.js and
// webpack.prod.js import this and extend it.
//
// Think of it as the base recipe: entry point, output location,
// loaders, and plugins that every build needs regardless of environment.

const cesiumSource = "node_modules/cesium/Source";
const cesiumWorkers = "../Build/Cesium/Workers";
const CopyWebpackPlugin = require("copy-webpack-plugin");
const path = require("path");
const webpack = require("webpack");
const HtmlWebpackPlugin = require("html-webpack-plugin");

// dotenv reads the .env file from disk and populates process.env.
// This happens only on the developer's machine or CI server at build time.
// The .env file is never committed to the repository (see .gitignore).
// In production CI/CD, the environment variables are injected by the
// pipeline directly — the .env file is not needed there.
require("dotenv").config();

// Verify required environment variables
if (process.env.CESIUM_ION_TOKEN === undefined) {
  throw new Error(
    "GEOSERVER_URL is not defined. " +
    "Copy .env.example to .env and set the value before building."
  );
}

module.exports = {
  // The single entry point of the application.
  entry: {
    app: "./src/index.js",
  },

  // Where the compiled bundle is written to disk.
  output: {
    filename: "app.js",
    path: path.resolve(__dirname, "dist"),
    // Required by CesiumJS: it uses multiline strings internally.
    sourcePrefix: "",
  },

  // CesiumJS uses its own AMD-style require() calls.
  // This tells Webpack to leave those alone.
  amd: {
    toUrlUndefined: true,
  },

  resolve: {
    alias: {
      cesium: path.resolve(__dirname, cesiumSource),
    },
    mainFiles: ["module", "main", "Cesium"],
  },

  module: {
    rules: [
      {
        test: /\.css$/,
        use: ["style-loader", "css-loader"],
      },
      {
        test: /\.(png|gif|jpg|jpeg|svg|xml|json)$/,
        use: ["url-loader"],
      },
    ],
  },

  plugins: [
    new HtmlWebpackPlugin({
      template: "src/index.html",
    }),

    // Copy CesiumJS static assets to the output directory.
    // These are not JS modules — they are images, shaders, and workers
    // that CesiumJS loads at runtime via its own internal fetch() calls.
    new CopyWebpackPlugin({
      patterns: [
        { from: path.join(cesiumSource, cesiumWorkers), to: "Workers" },
        { from: path.join(cesiumSource, "Assets"), to: "Assets" },
        { from: path.join(cesiumSource, "Widgets"), to: "Widgets" },
        { from: "src/css", to: "css" },
      ],
    }),

    // DefinePlugin performs a direct text substitution at build time.
    // Every place source code references CESIUM_BASE_URL or
    // process.env.CESIUM_ION_TOKEN, Webpack replaces it with the
    // actual string value before writing the bundle to disk.
    //
    // The token comes from process.env, populated by dotenv from
    // the local .env file (which is gitignored and never committed).
    // In CI/CD pipelines the variable is injected by the pipeline
    // directly, without needing a .env file at all.
    new webpack.DefinePlugin({
      CESIUM_BASE_URL: JSON.stringify(""),

      // CESIUM_ION_TOKEN — baked into the bundle at build time.
      // Never put the literal token in source code.
      "process.env.CESIUM_ION_TOKEN": JSON.stringify(
        process.env.CESIUM_ION_TOKEN
      ),

      // GEOSERVER_URL — controls how GeoServer requests are constructed.
      //
      // Development (.env): GEOSERVER_URL=
      //   Empty string -> URLs are relative paths like /geoserver/aam/wms
      //   -> webpack-dev-server proxy intercepts and forwards to Docker.
      //   -> Browser never makes a cross-origin request.
      //
      // Production (CI/CD): GEOSERVER_URL=https://api.myapp.com
      //   Full URL -> browser makes a direct cross-origin request.
      //   -> GeoServer must have CORS_ALLOWED_ORIGINS=https://myapp.com
      "process.env.GEOSERVER_URL": JSON.stringify(
        process.env.GEOSERVER_URL || ""
      ),
    }),
  ],
};

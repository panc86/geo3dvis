import * as Cesium from "cesium";
import "cesium/Widgets/widgets.css";
import "./css/main.css";

// The token is injected by Webpack's DefinePlugin at build time.
// It is read from the CESIUM_ION_TOKEN environment variable,
// which is set in the local .env file (not committed to git).
// The literal token string never appears in source code.
Cesium.Ion.defaultAccessToken = process.env.CESIUM_ION_TOKEN;

// GEOSERVER_URL is injected by DefinePlugin at build time.
//
// In development (.env has GEOSERVER_URL=):
//   process.env.GEOSERVER_URL is an empty string.
//   Constructing a URL as (GEOSERVER_URL + "/geoserver/aam/wms")
//   produces "/geoserver/aam/wms" — a relative path.
//   The webpack-dev-server proxy intercepts it and forwards it
//   to the Docker GeoServer container. The browser stays on one origin.
//
// In production (CI/CD sets GEOSERVER_URL=https://api.myapp.com):
//   Constructing the same URL produces the full cross-origin URL.
//   The browser makes a direct request. GeoServer must respond with
//   the correct CORS headers for the production app domain.
const geoserverUrl = process.env.GEOSERVER_URL;

// Initialize viewer with terrain
const viewer = new Cesium.Viewer("cesiumContainer");

// ViewModel for Knockout
class LayerViewModel {
  constructor() {
    this.layers = Cesium.knockout.observableArray([]);
  }

  toggleLayer(layer) {
    layer.dataSource.show = layer.visible();
    return true;
  }

  addLayer(name, dataSource, defaultVisibility = true) {
    dataSource.show = defaultVisibility;
    this.layers.push({
      name: name,
      visible: Cesium.knockout.observable(defaultVisibility),
      dataSource: dataSource,
    });
  }
}

const layerViewModel = new LayerViewModel();
Cesium.knockout.applyBindings(
  layerViewModel,
  document.getElementById("layerControl"),
);

// Airspace dimension (feet)
const ft2mt = 0.3048;
const corridor_ceiling = 2500;
const corridor_floor = 1500;
const corridor_width = 1000;

// Load layers
Promise.all([
  // VFR routes
  Cesium.GeoJsonDataSource.load(geoserverUrl + "/geoserver/aam/ows?service=WFS&version=1.0.0&request=GetFeature&typeName=aam%3AVFR&outputFormat=application%2Fjson&maxFeatures=50", {
    stroke: Cesium.Color.BLUE.withAlpha(0.1),
  }).then((dataSource) => {
    viewer.dataSources.add(dataSource);
    layerViewModel.addLayer("VFR Routes (Initial State Corridors)", dataSource);
    dataSource.entities.values.forEach((entity) => {
      entity.corridor = new Cesium.CorridorGraphics({
        positions: entity.polyline.positions,
        height: corridor_floor * ft2mt,
        extrudedHeight: corridor_ceiling * ft2mt,
        width: corridor_width * ft2mt,
        material: Cesium.Color.BLUE.withAlpha(0.7),
      });
    });
  }),

]).then(() => {
  // Set initial camera view
  viewer.camera.setView({
    destination: Cesium.Cartesian3.fromDegrees(54.5, 24.0, 50000.0),
    orientation: {
      heading: Cesium.Math.toRadians(0.0),
      pitch: Cesium.Math.toRadians(-45.0),
      roll: 0.0,
    },
  });
});

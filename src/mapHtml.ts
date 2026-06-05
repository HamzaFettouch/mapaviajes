import { TILE_URLS, TILE_ATTRIBUTION, FOG_OPACITY, FOG_COLOR } from './config';

// HTML autocontenido que se carga en el WebView. Renderiza el mapa, la niebla y el
// punto del usuario. Se comunica con React Native por postMessage en ambos sentidos.
export function buildMapHtml(): string {
  const tiles = JSON.stringify(TILE_URLS);
  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />
<link href="https://cdn.jsdelivr.net/npm/maplibre-gl@4/dist/maplibre-gl.css" rel="stylesheet" />
<script src="https://cdn.jsdelivr.net/npm/maplibre-gl@4/dist/maplibre-gl.js"></script>
<style>
  html, body, #map { margin: 0; padding: 0; height: 100%; width: 100%; background: ${JSON.stringify(FOG_COLOR)}; }
  .maplibregl-ctrl-attrib { font-size: 9px; }
</style>
</head>
<body>
<div id="map"></div>
<script>
  function send(obj){ if(window.ReactNativeWebView){ window.ReactNativeWebView.postMessage(JSON.stringify(obj)); } }

  var style = {
    version: 8,
    glyphs: 'https://demotiles.maplibre.org/font/{fontstack}/{range}.pbf',
    sources: {
      base: { type: 'raster', tiles: ${tiles}, tileSize: 256, attribution: ${JSON.stringify(TILE_ATTRIBUTION)} }
    },
    layers: [
      { id: 'bg', type: 'background', paint: { 'background-color': ${JSON.stringify(FOG_COLOR)} } },
      { id: 'base', type: 'raster', source: 'base' }
    ]
  };

  var map = new maplibregl.Map({
    container: 'map',
    style: style,
    center: [2.1734, 41.3851],
    zoom: 12,
    attributionControl: true,
    dragRotate: false,
    pitchWithRotate: false
  });

  var queue = [];
  window.__handleMsg = function(msg){
    if(!map.isStyleLoaded() || !map.getSource('fog')){ queue.push(msg); return; }
    apply(msg);
  };

  function apply(msg){
    if(msg.type === 'fog'){
      map.getSource('fog').setData(msg.data);
    } else if(msg.type === 'visited'){
      map.getSource('visited').setData(msg.data);
    } else if(msg.type === 'flyTo'){
      map.flyTo({ center: msg.center, zoom: msg.zoom || 13, speed: 1.4 });
    } else if(msg.type === 'me'){
      map.getSource('me').setData({ type: 'Feature', geometry: { type: 'Point', coordinates: [msg.lng, msg.lat] }, properties: {} });
    }
  }

  map.on('load', function(){
    map.addSource('fog', { type: 'geojson', data: { type: 'Feature', geometry: { type: 'Polygon', coordinates: [[[-179.9,-85],[179.9,-85],[179.9,85],[-179.9,85],[-179.9,-85]]] }, properties: {} } });
    map.addLayer({ id: 'fog', type: 'fill', source: 'fog', paint: { 'fill-color': ${JSON.stringify(FOG_COLOR)}, 'fill-opacity': ${FOG_OPACITY} } });

    map.addSource('visited', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    map.addLayer({ id: 'visited-line', type: 'line', source: 'visited', paint: { 'line-color': '#1D9E75', 'line-width': 0.6, 'line-opacity': 0.5 } });

    map.addSource('me', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    map.addLayer({ id: 'me-halo', type: 'circle', source: 'me', paint: { 'circle-radius': 14, 'circle-color': '#1D9E75', 'circle-opacity': 0.18 } });
    map.addLayer({ id: 'me-dot', type: 'circle', source: 'me', paint: { 'circle-radius': 6, 'circle-color': '#1D9E75', 'circle-stroke-color': '#ffffff', 'circle-stroke-width': 2 } });

    while(queue.length){ apply(queue.shift()); }
    send({ type: 'ready' });
  });

  map.on('error', function(e){ send({ type: 'error', message: (e && e.error && e.error.message) || 'map error' }); });
</script>
</body>
</html>`;
}

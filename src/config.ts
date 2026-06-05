// Configuración central de la app. Toca aquí para cambiar tiles, resolución, etc.

// Resolución H3 a la que "desbloqueamos" celdas.
// 9 ≈ celdas de ~0,1 km² (174 m de lado). Buen equilibrio para explorar una ciudad a pie.
// Sube a 10 para más granularidad, baja a 8 para celdas más grandes.
export const H3_RES = 9;

// Mapa base (tiles). Por defecto CARTO Voyager: claro y colorido, sin API key, ideal para
// que las zonas reveladas "destaquen" sobre la niebla oscura.
// PARA PRODUCCIÓN: sustituye por un proveedor con plan propio (MapTiler, Stadia, etc.).
// CARTO y OSM tienen políticas de uso que no permiten tráfico alto en una app publicada.
export const TILE_URLS = [
  'https://a.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png',
  'https://b.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png',
  'https://c.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png',
  'https://d.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png',
];

export const TILE_ATTRIBUTION = '© OpenStreetMap · © CARTO';

// Opacidad de la niebla sobre zonas NO exploradas (1 = totalmente oculto).
export const FOG_OPACITY = 0.93;

// Color de la niebla.
export const FOG_COLOR = '#0a0f1e';

// Cuántas celdas añade cada pulsación de "Simular paseo" (para probar sin caminar).
export const SIMULATE_POINTS = 140;

// Zoom al volar a una ciudad.
export const CITY_ZOOM = 13.5;

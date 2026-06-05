import {
  latLngToCell,
  cellToBoundary,
  cellToLatLng,
  polygonToCells,
} from 'h3-js';
import { H3_RES } from './config';
import { City } from './types';

// Punto (lng,lat) -> índice de celda H3.
export function cellOf(lng: number, lat: number): string {
  return latLngToCell(lat, lng, H3_RES);
}

// Centro de una celda como [lng, lat].
export function cellCenter(cell: string): [number, number] {
  const [lat, lng] = cellToLatLng(cell);
  return [lng, lat];
}

// Anillo cerrado de la celda en formato GeoJSON ([lng,lat], primer punto repetido al final).
export function cellRing(cell: string): [number, number][] {
  const boundary = cellToBoundary(cell, true) as [number, number][]; // [lng,lat]
  const ring = boundary.slice();
  ring.push(ring[0]);
  return ring;
}

// Nº total de celdas que cubren el bbox de una ciudad (el "100%" de esa ciudad).
// Se calcula una vez y se cachea.
const targetCache = new Map<string, number>();
export function cityTargetCount(city: City): number {
  if (targetCache.has(city.key)) return targetCache.get(city.key)!;
  const b = city.bbox;
  const ring: [number, number][] = [
    [b.minLng, b.minLat],
    [b.maxLng, b.minLat],
    [b.maxLng, b.maxLat],
    [b.minLng, b.maxLat],
    [b.minLng, b.minLat],
  ];
  // polygonToCells con isGeoJson=true espera coordenadas [lng,lat].
  const cells = polygonToCells([ring], H3_RES, true);
  targetCache.set(city.key, cells.length);
  return cells.length;
}

// Construye el polígono de niebla: un rectángulo enorme (todo el mundo) con un "agujero"
// por cada celda visitada. MapLibre renderiza los anillos extra como huecos automáticamente.
export function buildFogGeoJSON(visited: Iterable<string>) {
  const outer: [number, number][] = [
    [-179.9, -85],
    [179.9, -85],
    [179.9, 85],
    [-179.9, 85],
    [-179.9, -85],
  ];
  const holes: [number, number][][] = [];
  for (const cell of visited) holes.push(cellRing(cell));
  return {
    type: 'Feature' as const,
    geometry: {
      type: 'Polygon' as const,
      coordinates: [outer, ...holes],
    },
    properties: {},
  };
}

// FeatureCollection con las celdas visitadas (para dibujar un borde sutil de "explorado").
export function buildVisitedGeoJSON(visited: Iterable<string>) {
  const features = [];
  for (const cell of visited) {
    features.push({
      type: 'Feature' as const,
      geometry: { type: 'Polygon' as const, coordinates: [cellRing(cell)] },
      properties: {},
    });
  }
  return { type: 'FeatureCollection' as const, features };
}

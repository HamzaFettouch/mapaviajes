import { City, BBox } from './types';

// Generamos un bbox cuadrado-ish alrededor del centro.
// ~0,06° de longitud y ~0,045° de latitud => caja de ~10-13 km de lado en latitudes europeas.
function boxAround(lng: number, lat: number): BBox {
  const dLng = 0.06;
  const dLat = 0.045;
  return {
    minLng: lng - dLng,
    minLat: lat - dLat,
    maxLng: lng + dLng,
    maxLat: lat + dLat,
  };
}

function makeCity(key: string, name: string, flag: string, lng: number, lat: number): City {
  return { key, name, flag, center: [lng, lat], bbox: boxAround(lng, lat) };
}

export const CITIES: City[] = [
  makeCity('barcelona', 'Barcelona', '🏖', 2.1734, 41.3851),
  makeCity('madrid', 'Madrid', '☀', -3.7038, 40.4168),
  makeCity('lisboa', 'Lisboa', '🚋', -9.1393, 38.7223),
  makeCity('paris', 'París', '🗼', 2.3522, 48.8566),
  makeCity('roma', 'Roma', '🏛', 12.4964, 41.9028),
  makeCity('tokyo', 'Tokio', '⛩', 139.6917, 35.6895),
];

export function cityByKey(key: string): City {
  return CITIES.find((c) => c.key === key) ?? CITIES[0];
}

export function bboxContains(b: BBox, lng: number, lat: number): boolean {
  return lng >= b.minLng && lng <= b.maxLng && lat >= b.minLat && lat <= b.maxLat;
}

// Devuelve la clave de la ciudad que contiene este punto, o null.
export function cityForPoint(lng: number, lat: number): string | null {
  for (const c of CITIES) {
    if (bboxContains(c.bbox, lng, lat)) return c.key;
  }
  return null;
}

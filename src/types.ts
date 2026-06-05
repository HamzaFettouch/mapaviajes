export interface BBox {
  minLng: number;
  minLat: number;
  maxLng: number;
  maxLat: number;
}

export interface City {
  key: string;
  name: string;
  flag: string;
  center: [number, number]; // [lng, lat]
  bbox: BBox;
}

// Una celda visitada tal como vive en memoria / SQLite.
export interface VisitedCell {
  cell: string; // índice H3
  lng: number;
  lat: number;
  city: string | null; // a qué ciudad pertenece (o null si está fuera de todas)
}

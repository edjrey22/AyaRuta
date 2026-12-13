/** Coordenada [longitud, latitud] en WGS84, como en GeoJSON. */
export type LngLat = [number, number];

export type RoadClass =
  | 'primary'
  | 'secondary'
  | 'tertiary'
  | 'residential'
  | 'living_street'
  | 'unclassified'
  | 'service'
  | 'pedestrian';

/** Vía de OpenStreetMap ya simplificada para el prototipo. */
export interface Road {
  id: string;
  name: string | null;
  cls: RoadClass;
  /** Velocidad máxima en km/h si OSM la tiene. */
  maxspeed: number | null;
  oneway: boolean;
  coords: LngLat[];
}

export type PoiKind = 'mercado' | 'universidad' | 'colegio' | 'salud' | 'terminal' | 'plaza' | 'iglesia' | 'otro';

export interface Poi {
  name: string;
  kind: PoiKind;
  at: LngLat;
}

export interface OsmSnapshot {
  meta: {
    fuente: string;
    licencia: string;
    fecha: string;
    bbox: [number, number, number, number];
  };
  roads: Road[];
  signals: LngLat[];
  pois: Poi[];
}

export interface Edge {
  id: number;
  from: number;
  to: number;
  roadId: string;
  name: string | null;
  cls: RoadClass;
  lengthM: number;
  /** Tiempo a flujo libre t0 en segundos. */
  t0: number;
  /** Capacidad c en vehículos/hora. */
  capacity: number;
  /** El nodo final tiene semáforo (aplica la demora d1). */
  signalAtEnd: boolean;
  coords: LngLat[];
}

export interface Graph {
  nodes: LngLat[];
  edges: Edge[];
  /** Aristas salientes por nodo. */
  out: number[][];
}

export interface EdgeState {
  /** Relación volumen/capacidad X = v/c. */
  vc: number;
  /** Tiempo pronosticado t̂ en segundos (BPR). */
  t: number;
  /** Demora semafórica d1 en segundos (HCM), 0 si no hay semáforo. */
  d1: number;
  /** Severidad de avisos activos s ∈ [0, 1]. */
  s: number;
}

export interface Alert {
  id: string;
  title: string;
  kind: 'cierre' | 'marcha' | 'obra' | 'evento' | 'accidente';
  at: LngLat;
  severity: number;
}

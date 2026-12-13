import { haversine } from './geo';
import type { Alert, EdgeState, Graph, Poi, PoiKind, RoadClass } from './types';

/** Parámetros de la función BPR usados en la tesis. */
export const BPR_ALPHA = 0.15;
export const BPR_BETA = 4;
/** Ciclo y verde efectivo por defecto (s) para la demora uniforme del HCM. */
export const CYCLE = 90;
export const GREEN = 40;

/** t(e) = t0 · [1 + α (v/c)^β] */
export function bpr(t0: number, vc: number, alpha = BPR_ALPHA, beta = BPR_BETA): number {
  return t0 * (1 + alpha * Math.max(0, vc) ** beta);
}

/** Demora uniforme del HCM: d1 = 0,5·C·(1 − g/C)² / (1 − min(1, X)·g/C) */
export function hcmUniformDelay(x: number, cycle = CYCLE, green = GREEN): number {
  const gc = green / cycle;
  return (0.5 * cycle * (1 - gc) ** 2) / (1 - Math.min(1, Math.max(0, x)) * gc);
}

/**
 * Perfil horario de demanda (fracción de la hora punta) para una ciudad intermedia andina:
 * picos de entrada escolar y laboral (7–8 h), mediodía (13 h) y salida (18–19 h).
 */
export const HOURLY_PROFILE = [
  0.08, 0.05, 0.04, 0.04, 0.08, 0.22, 0.55, 0.95, 0.9, 0.62, 0.58, 0.66, 0.84, 0.92, 0.7, 0.6, 0.66, 0.82, 1.0, 0.94,
  0.7, 0.48, 0.3, 0.16,
];

export function profileAt(hour: number): number {
  const h = ((hour % 24) + 24) % 24;
  const i = Math.floor(h);
  const f = h - i;
  return HOURLY_PROFILE[i] * (1 - f) + HOURLY_PROFILE[(i + 1) % 24] * f;
}

/** Utilización de capacidad en hora punta por tipo de vía, antes de la atracción de lugares. */
const PEAK_UTIL: Record<RoadClass, number> = {
  primary: 0.78,
  secondary: 0.7,
  tertiary: 0.6,
  unclassified: 0.45,
  residential: 0.35,
  living_street: 0.3,
  service: 0.25,
  pedestrian: 0,
};

/** Peso de atracción de viajes de cada tipo de lugar de OSM (mercados y terminales atraen más). */
const POI_WEIGHT: Record<PoiKind, number> = {
  mercado: 0.45,
  terminal: 0.4,
  universidad: 0.3,
  colegio: 0.25,
  salud: 0.25,
  plaza: 0.2,
  iglesia: 0.05,
  otro: 0.05,
};
const POI_RADIUS = 450;

/** Variación determinista por arista (≈ ±10 %) para que vías iguales no se vean idénticas. */
function jitter(id: number): number {
  const x = Math.sin(id * 12.9898) * 43758.5453;
  return 0.9 + 0.2 * (x - Math.floor(x));
}

/** Atracción de cada arista según los lugares de interés de OSM cercanos a su punto medio. */
export function attraction(g: Graph, pois: Poi[]): number[] {
  return g.edges.map((e) => {
    const mid = e.coords[Math.floor(e.coords.length / 2)];
    let a = 1;
    for (const p of pois) {
      const d = haversine(mid, p.at);
      if (d < POI_RADIUS) a += POI_WEIGHT[p.kind] * (1 - d / POI_RADIUS);
    }
    return Math.min(a, 1.9);
  });
}

export interface Conditions {
  /** Hora local decimal (0–24). */
  hour: number;
  /** Lluvia en mm/h (Open-Meteo). */
  rainMm: number;
  alerts: Alert[];
}

/** Con lluvia la capacidad cae (HCM: 10–15 % con lluvia moderada). */
export function rainCapacityFactor(rainMm: number): number {
  if (rainMm >= 2.5) return 0.85;
  if (rainMm >= 0.5) return 0.9;
  return 1;
}

const ALERT_RADIUS = 60;

/**
 * Estado de cada arista: X = v/c, t̂ con BPR, d1 con HCM y severidad s de avisos cercanos.
 * La demanda es un modelo de demostración (perfil horario × atracción de OSM) que sustituye a la
 * simulación SUMO de la tesis mientras esta no esté disponible.
 */
export function computeStates(g: Graph, attr: number[], c: Conditions): EdgeState[] {
  const prof = profileAt(c.hour);
  const capF = rainCapacityFactor(c.rainMm);
  return g.edges.map((e, i) => {
    let s = 0;
    for (const a of c.alerts) {
      const near = e.coords.some((p) => haversine(p, a.at) < ALERT_RADIUS);
      if (near) s = Math.max(s, a.severity);
    }
    const v = e.capacity * PEAK_UTIL[e.cls] * prof * attr[i] * jitter(e.id);
    const cap = e.capacity * capF * (1 - 0.5 * s);
    const vc = cap > 0 ? v / cap : 0;
    const t = bpr(e.t0, vc);
    const d1 = e.signalAtEnd ? hcmUniformDelay(vc) : 0;
    return { vc, t, d1, s };
  });
}

/** Nivel de congestión 0–4 a partir de X (rangos de nivel de servicio). */
export function congestionLevel(vc: number): 0 | 1 | 2 | 3 | 4 {
  if (vc < 0.5) return 0;
  if (vc < 0.7) return 1;
  if (vc < 0.85) return 2;
  if (vc < 1) return 3;
  return 4;
}

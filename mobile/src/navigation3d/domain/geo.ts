import type { LatLon } from '../../api/types';

/** Coordenada en el orden de MapLibre: [longitud, latitud]. */
export type LngLat = [number, number];

const R_EARTH = 6_371_000;
const rad = (d: number) => (d * Math.PI) / 180;

export const toLngLat = (p: LatLon): LngLat => [p.lon, p.lat];

/** Distancia haversine en metros. */
export function distance(a: LngLat, b: LngLat): number {
  const dLat = rad(b[1] - a[1]);
  const dLon = rad(b[0] - a[0]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[1])) * Math.cos(rad(b[1])) * Math.sin(dLon / 2) ** 2;
  return 2 * R_EARTH * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Rumbo inicial de a hacia b, en grados de 0 a 360 (0 = norte, 90 = este). */
export function bearing(a: LngLat, b: LngLat): number {
  const y = Math.sin(rad(b[0] - a[0])) * Math.cos(rad(b[1]));
  const x = Math.cos(rad(a[1])) * Math.sin(rad(b[1])) - Math.sin(rad(a[1])) * Math.cos(rad(b[1])) * Math.cos(rad(b[0] - a[0]));
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

/** Diferencia de rumbo con signo, de −180 a 180 (positivo = giro a la derecha). */
export function turnAngle(from: number, to: number): number {
  return ((to - from + 540) % 360) - 180;
}

export interface Polyline {
  pts: LngLat[];
  /** Distancia acumulada hasta cada vértice, en metros. */
  cum: number[];
  length: number;
}

export function buildPolyline(path: LatLon[]): Polyline {
  const pts = path.map(toLngLat);
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + distance(pts[i - 1], pts[i]));
  return { pts, cum, length: cum[cum.length - 1] ?? 0 };
}

export interface Projection {
  /** Metros recorridos sobre la ruta hasta el punto proyectado. */
  along: number;
  /** Separación entre la posición y la ruta, en metros. */
  offset: number;
  /** Índice del tramo (entre pts[seg] y pts[seg+1]). */
  seg: number;
  point: LngLat;
}

/**
 * Proyecta una posición sobre la ruta. Usa una proyección equirectangular local por tramo:
 * en tramos urbanos de pocos cientos de metros el error es despreciable.
 * `minAlong` evita saltar hacia atrás cuando la ruta pasa dos veces cerca del mismo lugar.
 */
export function project(poly: Polyline, p: LngLat, minAlong = 0): Projection {
  let best: Projection = { along: 0, offset: Infinity, seg: 0, point: poly.pts[0] };
  for (let i = 0; i < poly.pts.length - 1; i++) {
    if (poly.cum[i + 1] < minAlong) continue;
    const a = poly.pts[i];
    const b = poly.pts[i + 1];
    const k = Math.cos(rad(a[1]));
    const bx = (b[0] - a[0]) * k;
    const by = b[1] - a[1];
    const px = (p[0] - a[0]) * k;
    const py = p[1] - a[1];
    const len2 = bx * bx + by * by;
    const segLen = poly.cum[i + 1] - poly.cum[i];
    const tMin = segLen > 0 ? Math.max(0, (minAlong - poly.cum[i]) / segLen) : 0;
    const t = len2 === 0 ? 0 : Math.max(tMin, Math.min(1, (px * bx + py * by) / len2));
    const q: LngLat = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    const off = distance(p, q);
    if (off < best.offset) {
      best = { along: poly.cum[i] + (poly.cum[i + 1] - poly.cum[i]) * t, offset: off, seg: i, point: q };
    }
  }
  return best;
}

/** Punto, tramo y rumbo a cierta distancia del origen sobre la ruta. */
export function pointAt(poly: Polyline, along: number): { point: LngLat; seg: number; heading: number } {
  const n = poly.pts.length;
  if (n < 2) return { point: poly.pts[0], seg: 0, heading: 0 };
  const s = Math.max(0, Math.min(poly.length, along));
  let i = 0;
  while (i < n - 2 && poly.cum[i + 1] < s) i++;
  const segLen = poly.cum[i + 1] - poly.cum[i];
  const t = segLen === 0 ? 0 : (s - poly.cum[i]) / segLen;
  const a = poly.pts[i];
  const b = poly.pts[i + 1];
  return { point: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], seg: i, heading: bearing(a, b) };
}

/** Divide la ruta en el tramo recorrido y el que falta, para pintarlos distinto. */
export function splitAt(poly: Polyline, along: number): { done: LngLat[]; rest: LngLat[] } {
  const { point, seg } = pointAt(poly, along);
  return { done: [...poly.pts.slice(0, seg + 1), point], rest: [point, ...poly.pts.slice(seg + 1)] };
}

/** Caja envolvente [[oeste, sur], [este, norte]]. */
export function bounds(pts: LngLat[]): [LngLat, LngLat] {
  let w = Infinity, s = Infinity, e = -Infinity, n = -Infinity;
  for (const [x, y] of pts) {
    w = Math.min(w, x); e = Math.max(e, x); s = Math.min(s, y); n = Math.max(n, y);
  }
  return [[w, s], [e, n]];
}

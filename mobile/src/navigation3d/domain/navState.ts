import type { Route } from '../../api/types';
import { buildPolyline, distance, type LngLat, pointAt, type Polyline, project } from './geo';
import { buildManeuvers, type Maneuver } from './maneuvers';

/** Umbrales de la spec 007. */
export const OFF_ROUTE_M = 40;
export const OFF_ROUTE_READINGS = 2;
export const ARRIVE_M = 25;
export const THEN_WINDOW_M = 150;
export const TRAFFIC_LOOKAHEAD_M = 800;
export const SATURATED_VC = 0.85;

export type Phase = 'preview' | 'navigating' | 'arrived';

export interface NavTrip {
  route: Route;
  poly: Polyline;
  maneuvers: Maneuver[];
}

export function prepareTrip(route: Route): NavTrip {
  const poly = buildPolyline(route.path);
  return { route, poly, maneuvers: buildManeuvers(route, poly) };
}

export interface NavState {
  phase: Phase;
  /** Metros recorridos sobre la ruta. */
  along: number;
  position: LngLat | null;
  heading: number;
  offRouteReadings: number;
  arrivedAt: Date | null;
}

export type NavAction =
  | { type: 'start' }
  | { type: 'position'; at: LngLat; now: Date }
  | { type: 'reset' };

export function initialNavState(trip: NavTrip): NavState {
  const start = pointAt(trip.poly, 0);
  return { phase: 'preview', along: 0, position: start.point, heading: start.heading, offRouteReadings: 0, arrivedAt: null };
}

/** Reductor puro de la navegación: no depende de React ni del GPS. */
export function navReducer(trip: NavTrip, s: NavState, a: NavAction): NavState {
  switch (a.type) {
    case 'start':
      return s.phase === 'preview' ? { ...s, phase: 'navigating' } : s;
    case 'reset':
      return initialNavState(trip);
    case 'position': {
      if (s.phase !== 'navigating') return s;
      const dest = trip.poly.pts[trip.poly.pts.length - 1];
      if (distance(a.at, dest) <= ARRIVE_M) {
        return { ...s, phase: 'arrived', along: trip.poly.length, position: dest, offRouteReadings: 0, arrivedAt: a.now };
      }
      const pr = project(trip.poly, a.at, Math.max(0, s.along - 30));
      if (pr.offset > OFF_ROUTE_M) {
        return { ...s, position: a.at, offRouteReadings: s.offRouteReadings + 1 };
      }
      const along = Math.max(s.along, pr.along);
      return { ...s, along, position: pr.point, heading: pointAt(trip.poly, along).heading, offRouteReadings: 0 };
    }
    default:
      return s;
  }
}

export type Notice =
  | { kind: 'off-route'; text: string }
  | { kind: 'traffic'; text: string; street: string };

export interface NavView {
  next: Maneuver;
  /** Distancia a la próxima maniobra, ya redondeada (spec 007, regla 2). */
  toNext: number;
  then: Maneuver | null;
  remainingM: number;
  remainingS: number;
  notice: Notice | null;
}

/** Redondeo para el conductor: a 10 m por debajo de 1 km y a 100 m por encima. */
export function roundDistance(m: number): number {
  const v = Math.max(0, m);
  return v < 1000 ? Math.round(v / 10) * 10 : Math.round(v / 100) * 100;
}

/** Arista de la ruta que contiene el punto `along` (las aristas coinciden con los tramos de path). */
function edgeIndexAt(trip: NavTrip, along: number): number {
  return pointAt(trip.poly, along).seg;
}

/** Lo que la pantalla muestra a partir del estado: solo lo esencial. */
export function navView(trip: NavTrip, s: NavState): NavView {
  const { poly, maneuvers, route } = trip;
  const next = maneuvers.find((m) => m.at > s.along + 1) ?? maneuvers[maneuvers.length - 1];
  const idx = maneuvers.indexOf(next);
  const after = maneuvers[idx + 1] ?? null;
  const then = after && after.at - next.at <= THEN_WINDOW_M ? after : null;
  const remainingM = Math.max(0, poly.length - s.along);
  // La ETA restante es proporcional a la ETA del backend (que ya incluye la congestión prevista).
  const remainingS = poly.length > 0 ? (route.eta_s * remainingM) / poly.length : 0;

  let notice: Notice | null = null;
  if (s.offRouteReadings >= OFF_ROUTE_READINGS) {
    notice = { kind: 'off-route', text: 'Fuera de ruta' };
  } else if (s.phase !== 'arrived') {
    const from = edgeIndexAt(trip, s.along);
    for (let i = from; i < route.edges.length && poly.cum[i] <= s.along + TRAFFIC_LOOKAHEAD_M; i++) {
      const e = route.edges[i];
      if (e && e.vc >= SATURATED_VC) {
        const street = e.name?.trim() || 'la vía';
        notice = { kind: 'traffic', text: `Tráfico lento en ${street}`, street };
        break;
      }
    }
  }
  return { next, toNext: roundDistance(next.at - s.along), then, remainingM, remainingS, notice };
}

import type { Route } from '../../api/types';
import { bearing, type Polyline, turnAngle } from './geo';

export type ManeuverKind = 'right' | 'left' | 'slight-right' | 'slight-left' | 'arrive';

export interface Maneuver {
  kind: ManeuverKind;
  /** Metros desde el origen hasta el punto de la maniobra. */
  at: number;
  /** Calle a la que se entra (nombre de la arista siguiente). */
  street: string;
}

/** Umbrales de giro en grados (spec 007). */
export const TURN_MIN = 30;
export const TURN_SHARP = 60;
/** Tramos más cortos que esto no definen rumbo (nodos casi superpuestos). */
const MIN_SEGMENT_M = 4;
/** Dos giros a menos de esta distancia se fusionan en uno. */
const MERGE_M = 15;

const UNNAMED = 'la vía';

function classify(angle: number): ManeuverKind | null {
  const a = Math.abs(angle);
  if (a < TURN_MIN) return null;
  const side = angle > 0 ? 'right' : 'left';
  return a < TURN_SHARP ? (`slight-${side}` as ManeuverKind) : side;
}

/**
 * Maniobras de la ruta a partir del contrato de GET /api/v1/routes:
 * la arista i une path[i] con path[i+1], así que la calle tras el nodo i es edges[i].name.
 */
export function buildManeuvers(route: Pick<Route, 'edges'>, poly: Polyline): Maneuver[] {
  const out: Maneuver[] = [];
  const { pts, cum } = poly;
  const name = (i: number) => route.edges[i]?.name?.trim() || UNNAMED;
  // Índices de tramos con longitud suficiente para tener rumbo propio.
  const segs: number[] = [];
  for (let i = 0; i < pts.length - 1; i++) if (cum[i + 1] - cum[i] >= MIN_SEGMENT_M) segs.push(i);

  for (let k = 1; k < segs.length; k++) {
    const prev = segs[k - 1];
    const next = segs[k];
    const angle = turnAngle(bearing(pts[prev], pts[prev + 1]), bearing(pts[next], pts[next + 1]));
    const kind = classify(angle);
    if (!kind) continue;
    // Una curva suave dentro de la misma calle no es una maniobra.
    if (kind.startsWith('slight') && name(prev) === name(next)) continue;
    const m: Maneuver = { kind, at: cum[next], street: name(next) };
    const last = out[out.length - 1];
    if (last && m.at - last.at < MERGE_M) {
      out[out.length - 1] = { ...m, kind: kind.startsWith('slight') ? last.kind : kind };
    } else {
      out.push(m);
    }
  }
  out.push({ kind: 'arrive', at: poly.length, street: 'tu destino' });
  return out;
}

export function maneuverText(m: Maneuver): string {
  switch (m.kind) {
    case 'right': return 'Gira a la derecha';
    case 'left': return 'Gira a la izquierda';
    case 'slight-right': return 'Gira levemente a la derecha';
    case 'slight-left': return 'Gira levemente a la izquierda';
    default: return 'Llegas a tu destino';
  }
}

/** Texto corto para «Luego, …». */
export function thenText(m: Maneuver): string {
  if (m.kind === 'arrive') return 'Luego, llegas';
  return `Luego, ${m.kind.endsWith('right') ? 'a la derecha' : 'a la izquierda'}`;
}

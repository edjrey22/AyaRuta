import { congestionLevel } from '../domain/traffic';
import type { EdgeState, Graph, LngLat } from '../domain/types';

/** Mensajes que la app envía al mapa del WebView. */
export type MapMessage =
  | { type: 'setNetwork'; segments: { c: LngLat[]; m: 0 | 1 }[] }
  | { type: 'setLevels'; levels: number[] }
  | { type: 'setSignals'; points: LngLat[] }
  | { type: 'setAlerts'; alerts: { at: LngLat; title: string }[] }
  | { type: 'setRoutes'; usual: LngLat[] | null; dynamic: LngLat[] | null; fit?: boolean; bottom?: number }
  | { type: 'setPins'; origin: LngLat | null; dest: LngLat | null }
  | { type: 'setLayers'; traffic?: boolean; signals?: boolean; alerts?: boolean }
  | { type: 'set3D'; on: boolean }
  | { type: 'resetNorth' }
  | { type: 'flyTo'; center: LngLat; zoom?: number };

/** Mensajes que el mapa devuelve a la app. */
export type MapEvent =
  | { type: 'ready' }
  | { type: 'press'; lngLat: LngLat }
  | { type: 'camera'; bearing: number; pitch: number }
  | { type: 'error'; msg: string };

const round = (c: LngLat): LngLat => [+c[0].toFixed(5), +c[1].toFixed(5)];

/**
 * Agrupa las dos direcciones de cada tramo en un solo segmento visible.
 * Devuelve los segmentos y, por segmento, los ids de arista que lo componen.
 */
export function networkSegments(g: Graph) {
  const byPair = new Map<string, number>();
  const segments: { c: LngLat[]; m: 0 | 1 }[] = [];
  const members: number[][] = [];
  for (const e of g.edges) {
    if (e.cls === 'service') continue;
    const key = e.from < e.to ? `${e.from}-${e.to}` : `${e.to}-${e.from}`;
    let i = byPair.get(key);
    if (i === undefined) {
      i = segments.length;
      byPair.set(key, i);
      const major = e.cls === 'primary' || e.cls === 'secondary' || e.cls === 'tertiary' ? 1 : 0;
      segments.push({ c: e.coords.map(round), m: major });
      members.push([]);
    }
    members[i].push(e.id);
  }
  return { segments, members };
}

/**
 * Nivel de tráfico por segmento: el peor de sus dos sentidos.
 * Como en los navegadores, las calles locales fluidas no se pintan (−1) para no saturar el mapa.
 */
export function segmentLevels(members: number[][], states: EdgeState[], major?: (0 | 1)[]): number[] {
  return members.map((ids, i) => {
    const lvl = congestionLevel(Math.max(...ids.map((id) => states[id].vc)));
    return major && !major[i] && lvl < 2 ? -1 : lvl;
  });
}

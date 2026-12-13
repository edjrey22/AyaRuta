import type { LngLat, OsmSnapshot, PoiKind } from './types';
import { haversine } from './geo';

export interface Place {
  id: string;
  name: string;
  detail: string;
  at: LngLat;
  kind: PoiKind | 'calle';
}

export const PLAZA_MAYOR: Place = {
  id: 'plaza-mayor',
  name: 'Plaza Mayor de Ayacucho',
  detail: 'Centro histórico',
  at: [-74.22584, -13.16027],
  kind: 'plaza',
};

const KIND_LABEL: Record<Place['kind'], string> = {
  mercado: 'Mercado',
  universidad: 'Universidad',
  colegio: 'Colegio',
  salud: 'Salud',
  terminal: 'Terminal de buses',
  plaza: 'Plaza o parque',
  iglesia: 'Iglesia',
  otro: 'Lugar',
  calle: 'Calle',
};

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');

/** Índice de búsqueda: lugares de interés y calles con nombre de OSM (una entrada por calle). */
export function buildPlaces(snap: OsmSnapshot): Place[] {
  const out: Place[] = [PLAZA_MAYOR];
  snap.pois.forEach((p, i) =>
    out.push({ id: `poi-${i}`, name: p.name, detail: KIND_LABEL[p.kind], at: p.at, kind: p.kind }),
  );
  const streets = new Map<string, LngLat[]>();
  for (const r of snap.roads) {
    if (!r.name) continue;
    const arr = streets.get(r.name) ?? [];
    arr.push(r.coords[Math.floor(r.coords.length / 2)]);
    streets.set(r.name, arr);
  }
  streets.forEach((pts, name) => {
    // El punto de la calle más cercano a su centroide, para que el destino caiga sobre la vía.
    const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length;
    const cy = pts.reduce((a, p) => a + p[1], 0) / pts.length;
    const at = pts.reduce((best, p) => (haversine(p, [cx, cy]) < haversine(best, [cx, cy]) ? p : best), pts[0]);
    out.push({ id: `calle-${name}`, name, detail: KIND_LABEL.calle, at, kind: 'calle' });
  });
  return out;
}

export function searchPlaces(places: Place[], q: string, limit = 12): Place[] {
  const n = norm(q.trim());
  if (!n) return places.filter((p) => p.kind !== 'calle').slice(0, limit);
  const starts: Place[] = [];
  const contains: Place[] = [];
  for (const p of places) {
    const name = norm(p.name);
    if (name.startsWith(n) || name.split(/\s+/).some((w) => w.startsWith(n))) starts.push(p);
    else if (name.includes(n)) contains.push(p);
  }
  return [...starts, ...contains].slice(0, limit);
}

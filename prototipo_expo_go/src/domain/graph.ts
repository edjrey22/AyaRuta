import { haversine, lineLength, nodeKey } from './geo';
import type { Edge, Graph, LngLat, OsmSnapshot, RoadClass } from './types';

/**
 * Velocidad de flujo libre (km/h) y capacidad (veh/h por sentido) por tipo de vía.
 * Valores urbanos de referencia del HCM para vías con semáforos y anchos típicos del centro de Ayacucho.
 */
export const ROAD_PARAMS: Record<RoadClass, { speed: number; capacity: number }> = {
  primary: { speed: 40, capacity: 1800 },
  secondary: { speed: 35, capacity: 1400 },
  tertiary: { speed: 30, capacity: 1000 },
  unclassified: { speed: 25, capacity: 700 },
  residential: { speed: 25, capacity: 600 },
  living_street: { speed: 15, capacity: 300 },
  service: { speed: 15, capacity: 300 },
  pedestrian: { speed: 0, capacity: 0 },
};

/** Construye el grafo dirigido: corta cada vía en las intersecciones y crea una arista por sentido. */
export function buildGraph(snap: OsmSnapshot): Graph {
  const drivable = snap.roads.filter((r) => r.cls !== 'pedestrian' && r.coords.length >= 2);

  // Cuántas vías tocan cada vértice: si son 2 o más, es una intersección.
  const touch = new Map<string, number>();
  for (const r of drivable) {
    const seen = new Set<string>();
    for (const p of r.coords) {
      const k = nodeKey(p);
      if (!seen.has(k)) touch.set(k, (touch.get(k) ?? 0) + 1);
      seen.add(k);
    }
  }
  const signalKeys = new Set(snap.signals.map(nodeKey));
  const signalPts = snap.signals;

  const nodes: LngLat[] = [];
  const index = new Map<string, number>();
  const nodeId = (p: LngLat) => {
    const k = nodeKey(p);
    let i = index.get(k);
    if (i === undefined) {
      i = nodes.length;
      nodes.push(p);
      index.set(k, i);
    }
    return i;
  };
  // Un semáforo de OSM a menos de 15 m de una intersección se asigna a ella.
  const hasSignal = (p: LngLat) => signalKeys.has(nodeKey(p)) || signalPts.some((s) => haversine(s, p) < 15);

  const edges: Edge[] = [];
  const addEdge = (from: number, to: number, coords: LngLat[], r: (typeof drivable)[number]) => {
    const lengthM = lineLength(coords);
    if (lengthM < 1) return;
    const prm = ROAD_PARAMS[r.cls];
    const speed = Math.min(r.maxspeed ?? prm.speed, prm.speed + 10);
    edges.push({
      id: edges.length,
      from,
      to,
      roadId: r.id,
      name: r.name,
      cls: r.cls,
      lengthM,
      t0: lengthM / (speed / 3.6),
      capacity: prm.capacity,
      signalAtEnd: hasSignal(nodes[to]),
      coords,
    });
  };

  for (const r of drivable) {
    let start = 0;
    for (let i = 1; i < r.coords.length; i++) {
      const isLast = i === r.coords.length - 1;
      if (isLast || (touch.get(nodeKey(r.coords[i])) ?? 0) > 1) {
        const piece = r.coords.slice(start, i + 1);
        const a = nodeId(piece[0]);
        const b = nodeId(piece[piece.length - 1]);
        if (a !== b) {
          addEdge(a, b, piece, r);
          if (!r.oneway) addEdge(b, a, [...piece].reverse(), r);
        }
        start = i;
      }
    }
  }

  const out: number[][] = nodes.map(() => []);
  for (const e of edges) out[e.from].push(e.id);
  return { nodes, edges, out };
}

/** Nodo del grafo más cercano a un punto (búsqueda lineal; el grafo del centro tiene pocos miles de nodos). */
export function nearestNode(g: Graph, p: LngLat): number {
  let best = -1;
  let bestD = Infinity;
  for (let i = 0; i < g.nodes.length; i++) {
    if (g.out[i].length === 0) continue;
    const d = haversine(g.nodes[i], p);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return best;
}

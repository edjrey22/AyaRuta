import { haversine } from './geo';
import type { EdgeState, Graph, LngLat } from './types';

/** Factor de penalización por avisos λ de la tesis. */
export const LAMBDA = 2;
/** Velocidad máxima de la red (m/s) para que la heurística de A* sea admisible. */
const VMAX = 50 / 3.6;

/** w(e,t) = t̂(e,t)·(1 + λ·s(e,t)) + d1 */
export function dynamicWeight(st: EdgeState, lambda = LAMBDA): number {
  return st.t * (1 + lambda * st.s) + st.d1;
}

export interface RouteResult {
  edges: number[];
  coords: LngLat[];
  lengthM: number;
  /** Tiempo esperado con el estado del tráfico (s). */
  timeS: number;
  /** Demora por tráfico frente a flujo libre (s). */
  delayS: number;
  /** Porcentaje del recorrido en aristas con X ≥ 0,85. */
  saturatedPct: number;
  expanded: number;
}

class MinHeap {
  private a: [number, number][] = [];
  get size() {
    return this.a.length;
  }
  push(k: number, v: number) {
    const a = this.a;
    a.push([k, v]);
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (a[p][0] <= a[i][0]) break;
      [a[p], a[i]] = [a[i], a[p]];
      i = p;
    }
  }
  pop(): [number, number] {
    const a = this.a;
    const top = a[0];
    const last = a.pop()!;
    if (a.length) {
      a[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        const r = l + 1;
        let m = i;
        if (l < a.length && a[l][0] < a[m][0]) m = l;
        if (r < a.length && a[r][0] < a[m][0]) m = r;
        if (m === i) break;
        [a[m], a[i]] = [a[i], a[m]];
        i = m;
      }
    }
    return top;
  }
}

/** A* con heurística distancia/VMAX, que nunca sobreestima el tiempo restante. */
export function astar(g: Graph, src: number, dst: number, weight: (edgeId: number) => number): number[] | null {
  const n = g.nodes.length;
  const dist = new Float64Array(n).fill(Infinity);
  const prevEdge = new Int32Array(n).fill(-1);
  const closed = new Uint8Array(n);
  const h = (i: number) => haversine(g.nodes[i], g.nodes[dst]) / VMAX;
  const heap = new MinHeap();
  dist[src] = 0;
  heap.push(h(src), src);
  let expanded = 0;
  while (heap.size) {
    const [, u] = heap.pop();
    if (closed[u]) continue;
    closed[u] = 1;
    expanded++;
    if (u === dst) break;
    for (const eid of g.out[u]) {
      const e = g.edges[eid];
      const nd = dist[u] + weight(eid);
      if (nd < dist[e.to]) {
        dist[e.to] = nd;
        prevEdge[e.to] = eid;
        heap.push(nd + h(e.to), e.to);
      }
    }
  }
  if (!Number.isFinite(dist[dst])) return null;
  const path: number[] = [];
  for (let v = dst; v !== src; v = g.edges[prevEdge[v]].from) path.push(prevEdge[v]);
  (path as number[] & { expanded?: number }).expanded = expanded;
  return path.reverse();
}

export function summarize(g: Graph, states: EdgeState[], path: number[]): RouteResult {
  const coords: LngLat[] = [];
  let lengthM = 0;
  let timeS = 0;
  let freeS = 0;
  let satLen = 0;
  for (const eid of path) {
    const e = g.edges[eid];
    const st = states[eid];
    coords.push(...(coords.length ? e.coords.slice(1) : e.coords));
    lengthM += e.lengthM;
    timeS += st.t + st.d1;
    freeS += e.t0;
    if (st.vc >= 0.85) satLen += e.lengthM;
  }
  return {
    edges: path,
    coords,
    lengthM,
    timeS,
    delayS: Math.max(0, timeS - freeS),
    saturatedPct: lengthM ? (100 * satLen) / lengthM : 0,
    expanded: (path as number[] & { expanded?: number }).expanded ?? 0,
  };
}

/** Ruta habitual (la más corta en distancia) y ruta dinámica (peso de la tesis). */
export function compareRoutes(g: Graph, states: EdgeState[], src: number, dst: number) {
  const usual = astar(g, src, dst, (id) => g.edges[id].lengthM / VMAX);
  const dynamic = astar(g, src, dst, (id) => dynamicWeight(states[id]));
  if (!usual || !dynamic) return null;
  return { usual: summarize(g, states, usual), dynamic: summarize(g, states, dynamic) };
}

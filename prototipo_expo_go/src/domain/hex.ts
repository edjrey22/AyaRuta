import { cellToBoundary, gridDisk, latLngToCell } from 'h3-js';
import type { EdgeState, Graph } from './types';

/** Resolución H3 de la tesis para el centro histórico (celdas de ≈ 66 m de lado). */
export const H3_RES = 10;
/** z crítico de Gi* para 99 % de confianza (unilateral). */
export const Z99 = 2.576;

export interface HexCell {
  h3: string;
  /** X media ponderada por longitud. */
  vc: number;
  /** Puntaje z de Getis-Ord Gi*. */
  z: number;
  /** Punto caliente significativo al 99 %. */
  hot: boolean;
  boundary: [number, number][];
}

/** Agrega X = v/c por celda H3 (ponderado por longitud de arista). */
export function aggregate(g: Graph, states: EdgeState[], res = H3_RES): Map<string, { vc: number; len: number }> {
  const acc = new Map<string, { sum: number; len: number }>();
  g.edges.forEach((e, i) => {
    const mid = e.coords[Math.floor(e.coords.length / 2)];
    const h = latLngToCell(mid[1], mid[0], res);
    const a = acc.get(h) ?? { sum: 0, len: 0 };
    a.sum += states[i].vc * e.lengthM;
    a.len += e.lengthM;
    acc.set(h, a);
  });
  const out = new Map<string, { vc: number; len: number }>();
  acc.forEach((a, h) => out.set(h, { vc: a.len ? a.sum / a.len : 0, len: a.len }));
  return out;
}

/**
 * Getis-Ord Gi* con contigüidad binaria k = 1 (la celda y sus 6 vecinas):
 * Gi* = (Σ wij xj − X̄ Σ wij) / (S · sqrt((n Σ wij² − (Σ wij)²) / (n − 1)))
 */
export function getisOrd(values: Map<string, number>): Map<string, number> {
  const keys = [...values.keys()];
  const n = keys.length;
  const z = new Map<string, number>();
  if (n < 3) {
    keys.forEach((k) => z.set(k, 0));
    return z;
  }
  const xs = keys.map((k) => values.get(k)!);
  const mean = xs.reduce((a, b) => a + b, 0) / n;
  const s = Math.sqrt(xs.reduce((a, b) => a + b * b, 0) / n - mean * mean);
  for (const k of keys) {
    let sumWX = 0;
    let sumW = 0;
    for (const nb of gridDisk(k, 1)) {
      const x = values.get(nb);
      if (x === undefined) continue;
      sumWX += x;
      sumW += 1;
    }
    const den = s * Math.sqrt((n * sumW - sumW * sumW) / (n - 1));
    z.set(k, den > 0 ? (sumWX - mean * sumW) / den : 0);
  }
  return z;
}

export function heatCells(g: Graph, states: EdgeState[], res = H3_RES): HexCell[] {
  const agg = aggregate(g, states, res);
  const vals = new Map<string, number>();
  agg.forEach((v, k) => vals.set(k, v.vc));
  const z = getisOrd(vals);
  return [...agg.entries()].map(([h3, v]) => {
    const zi = z.get(h3) ?? 0;
    return {
      h3,
      vc: v.vc,
      z: zi,
      hot: zi >= Z99,
      boundary: cellToBoundary(h3, true) as [number, number][],
    };
  });
}

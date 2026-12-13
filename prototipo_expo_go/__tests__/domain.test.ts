import snapshot from '../src/data/ayacucho_osm.json';
import { buildGraph, nearestNode } from '../src/domain/graph';
import { bpr, computeStates, attraction, hcmUniformDelay, profileAt, rainCapacityFactor, congestionLevel } from '../src/domain/traffic';
import { compareRoutes, dynamicWeight, astar } from '../src/domain/routing';
import { heatCells, getisOrd } from '../src/domain/hex';
import { haversine } from '../src/domain/geo';
import type { OsmSnapshot } from '../src/domain/types';

const snap = snapshot as unknown as OsmSnapshot;
const PLAZA: [number, number] = [-74.22584, -13.16027];

describe('ecuaciones de la tesis', () => {
  test('BPR con α = 0,15 y β = 4', () => {
    expect(bpr(60, 0)).toBe(60);
    expect(bpr(60, 1)).toBeCloseTo(69);
    expect(bpr(100, 0.8)).toBeCloseTo(106.144, 3);
  });
  test('demora uniforme del HCM con C = 90 s y g = 40 s', () => {
    expect(hcmUniformDelay(0.5)).toBeCloseTo((0.5 * 90 * (50 / 90) ** 2) / (1 - 0.5 * (40 / 90)), 6);
    expect(hcmUniformDelay(1.4)).toBeCloseTo(hcmUniformDelay(1), 6);
  });
  test('peso dinámico w = t̂(1 + λs) + d1 con λ = 2', () => {
    expect(dynamicWeight({ vc: 0.5, t: 30, d1: 10, s: 0 })).toBe(40);
    expect(dynamicWeight({ vc: 0.5, t: 30, d1: 10, s: 1 })).toBe(100);
  });
  test('perfil horario y lluvia', () => {
    expect(profileAt(18)).toBe(1);
    expect(profileAt(3)).toBeLessThan(0.1);
    expect(rainCapacityFactor(0)).toBe(1);
    expect(rainCapacityFactor(3)).toBe(0.85);
    expect(congestionLevel(0.4)).toBe(0);
    expect(congestionLevel(1.2)).toBe(4);
  });
});

describe('grafo de OpenStreetMap de Ayacucho', () => {
  const g = buildGraph(snap);
  const attr = attraction(g, snap.pois);
  test('se construye un grafo conexo con semáforos', () => {
    expect(snap.meta.licencia).toMatch(/ODbL/);
    expect(g.edges.length).toBeGreaterThan(5000);
    expect(g.edges.some((e) => e.signalAtEnd)).toBe(true);
    const n = nearestNode(g, PLAZA);
    expect(haversine(g.nodes[n], PLAZA)).toBeLessThan(120);
  });
  test('en hora punta la ruta dinámica no es más lenta que la habitual', () => {
    const states = computeStates(g, attr, { hour: 18, rainMm: 0, alerts: [] });
    const src = nearestNode(g, PLAZA);
    const dst = nearestNode(g, [-74.2128, -13.1478]);
    const r = compareRoutes(g, states, src, dst)!;
    expect(r).not.toBeNull();
    expect(r.dynamic.timeS).toBeLessThanOrEqual(r.usual.timeS + 1e-6);
    expect(r.usual.lengthM).toBeLessThanOrEqual(r.dynamic.lengthM + 1e-6);
    expect(r.dynamic.coords.length).toBeGreaterThan(2);
  });
  test('un aviso de cierre hace que la ruta lo esquive', () => {
    const src = nearestNode(g, PLAZA);
    const dst = nearestNode(g, [-74.2128, -13.1478]);
    const base = computeStates(g, attr, { hour: 10, rainMm: 0, alerts: [] });
    const r0 = compareRoutes(g, base, src, dst)!;
    const mid = r0.dynamic.coords[Math.floor(r0.dynamic.coords.length / 2)];
    const withAlert = computeStates(g, attr, { hour: 10, rainMm: 0, alerts: [{ id: 'a', title: 'Cierre', kind: 'cierre', at: mid, severity: 1 }] });
    const r1 = compareRoutes(g, withAlert, src, dst)!;
    expect(r1.dynamic.edges.join()).not.toEqual(r0.dynamic.edges.join());
  });
  test('A* devuelve null si no hay camino', () => {
    const isolated = { nodes: [PLAZA, [-74.2, -13.1] as [number, number]], edges: [], out: [[], []] };
    expect(astar(isolated, 0, 1, () => 1)).toBeNull();
  });
  test('mapa de calor H3 con Gi*', () => {
    const states = computeStates(g, attr, { hour: 18, rainMm: 2, alerts: [] });
    const cells = heatCells(g, states);
    expect(cells.length).toBeGreaterThan(100);
    expect(cells.some((c) => c.hot)).toBe(true);
    expect(cells[0].boundary.length).toBeGreaterThanOrEqual(6);
  });
  test('Gi* con menos de 3 celdas devuelve cero', () => {
    const z = getisOrd(new Map([['8a2a1072b59ffff', 1]]));
    expect(z.get('8a2a1072b59ffff')).toBe(0);
  });
});

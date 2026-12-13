// Script de verificación: genera los mensajes que la app envía al mapa, para revisar el render fuera del teléfono.
import { writeFileSync } from 'fs';
import snapshot from '../src/data/ayacucho_osm.json';
import { buildGraph, nearestNode } from '../src/domain/graph';
import { heatCells } from '../src/domain/hex';
import { compareRoutes } from '../src/domain/routing';
import { attraction, computeStates } from '../src/domain/traffic';
import type { OsmSnapshot } from '../src/domain/types';
import { hexPayload, networkSegments, segmentLevels } from '../src/map/payloads';

const snap = snapshot as unknown as OsmSnapshot;
const t0 = Date.now();
const g = buildGraph(snap);
const t1 = Date.now();
const attr = attraction(g, snap.pois);
const states = computeStates(g, attr, { hour: 18.5, rainMm: 0, alerts: [] });
const cells = heatCells(g, states);
const t2 = Date.now();
const net = networkSegments(g);
const r = compareRoutes(g, states, nearestNode(g, [-74.22584, -13.16027]), nearestNode(g, [-74.2128, -13.1478]))!;
const t3 = Date.now();
const msgs = [
  { type: 'setNetwork', segments: net.segments },
  { type: 'setLevels', levels: segmentLevels(net.members, states, net.segments.map((x) => x.m)) },
  { type: 'setHex', cells: hexPayload(cells) },
  { type: 'setSignals', points: snap.signals },
  { type: 'setPins', origin: [-74.22584, -13.16027], dest: r.dynamic.coords[r.dynamic.coords.length - 1] },
  { type: 'setRoutes', usual: r.usual.coords, dynamic: r.dynamic.coords, fit: true, bottom: 360 },
];
writeFileSync(process.argv[2], JSON.stringify(msgs));
console.log({ graphMs: t1 - t0, statesHexMs: t2 - t1, routeMs: t3 - t2, edges: g.edges.length, cells: cells.length, hot: cells.filter((c) => c.hot).length,
  usualMin: (r.usual.timeS / 60).toFixed(1), dynMin: (r.dynamic.timeS / 60).toFixed(1), usualKm: (r.usual.lengthM / 1000).toFixed(2), dynKm: (r.dynamic.lengthM / 1000).toFixed(2),
  bytes: JSON.stringify(msgs).length });

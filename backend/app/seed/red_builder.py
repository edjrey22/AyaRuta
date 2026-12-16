"""Construcción de la red vial dirigida del AMA a partir de GeoJSON de OpenStreetMap (spec 006).

Funciones puras (sin base de datos) para poder probarlas con redes pequeñas.
"""
from __future__ import annotations

import math
from collections import defaultdict

# clase OSM -> (velocidad libre km/h, capacidad veh/h, carriles)
CLASS_ATTRS: dict[str, tuple[float, float, int]] = {
    "motorway": (60, 2200, 2),
    "trunk": (50, 2000, 2),
    "primary": (45, 1800, 2),
    "secondary": (40, 1400, 2),
    "tertiary": (30, 1000, 1),
    "unclassified": (25, 700, 1),
    "residential": (25, 600, 1),
    "living_street": (15, 300, 1),
    "service": (15, 300, 1),
}
DEFAULT_ATTRS = (25.0, 600.0, 1)
DISTRICTS = {
    "050101": "Ayacucho",
    "050104": "Carmen Alto",
    "050110": "San Juan Bautista",
    "050115": "Jesús Nazareno",
    "050116": "Andrés Avelino Cáceres Dorregaray",
}
SIGNAL_RADIUS_M = 25.0
SIGNAL_CYCLE_S, SIGNAL_GREEN_S = 90.0, 40.0


def _key(lon: float, lat: float) -> tuple[float, float]:
    return (round(lon, 7), round(lat, 7))


def haversine_m(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6_371_000.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp, dl = p2 - p1, math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(math.sqrt(a))


def _largest_scc(n_nodes: list[int], adj: dict[int, list[int]]) -> set[int]:
    """Mayor componente fuertemente conexo (Kosaraju iterativo)."""
    order, seen = [], set()
    for s in n_nodes:
        if s in seen:
            continue
        seen.add(s)
        stack = [(s, iter(adj.get(s, ())))]
        while stack:
            v, it = stack[-1]
            nxt = next(it, None)
            if nxt is None:
                order.append(v)
                stack.pop()
            elif nxt not in seen:
                seen.add(nxt)
                stack.append((nxt, iter(adj.get(nxt, ()))))
    radj: dict[int, list[int]] = defaultdict(list)
    for a, bs in adj.items():
        for b in bs:
            radj[b].append(a)
    best: set[int] = set()
    assigned: set[int] = set()
    for s in reversed(order):
        if s in assigned:
            continue
        comp, stack = {s}, [s]
        assigned.add(s)
        while stack:
            v = stack.pop()
            for u in radj.get(v, ()):
                if u not in assigned:
                    assigned.add(u)
                    comp.add(u)
                    stack.append(u)
        if len(comp) > len(best):
            best = comp
    return best


def build_network(roads: list[dict], intersections: list[dict],
                  signals: list[tuple[float, float]] | None = None,
                  largest_component: bool = True) -> dict:
    """Convierte features GeoJSON (LineString) en nodos y aristas dirigidas.

    roads: features con properties {nombre, clase, vel_max_kmh, sentido_unico, ubigeo}.
    intersections: features Point (conectores). signals: lista de (lat, lon).
    Devuelve {"nodes": [[id, lat, lon, signal]], "edges": [[id, src, dst, name, length, speed, cap,
    lanes, district]]}.
    """
    cut_points = {_key(*f["geometry"]["coordinates"][:2]) for f in intersections}
    for f in roads:
        co = f["geometry"]["coordinates"]
        cut_points.add(_key(*co[0][:2]))
        cut_points.add(_key(*co[-1][:2]))

    node_id: dict[tuple[float, float], int] = {}

    def nid(k: tuple[float, float]) -> int:
        if k not in node_id:
            node_id[k] = len(node_id) + 1
        return node_id[k]

    best: dict[tuple[int, int], list] = {}
    for f in roads:
        p = f["properties"]
        speed, cap, lanes = CLASS_ATTRS.get(p.get("clase") or "", DEFAULT_ATTRS)
        if p.get("vel_max_kmh"):
            speed = float(p["vel_max_kmh"])
        name = p.get("nombre") or ""
        district = DISTRICTS.get(p.get("ubigeo") or "", "Ayacucho")
        co = [_key(*c[:2]) for c in f["geometry"]["coordinates"]]
        start, length = 0, 0.0
        for i in range(1, len(co)):
            length += haversine_m(co[i - 1][1], co[i - 1][0], co[i][1], co[i][0])
            if co[i] in cut_points or i == len(co) - 1:
                a, b = nid(co[start]), nid(co[i])
                if a != b and length > 0:
                    pairs = [(a, b)] if p.get("sentido_unico") else [(a, b), (b, a)]
                    for s, t in pairs:
                        rec = [s, t, name, round(length, 1), speed, cap, lanes, district]
                        if (s, t) not in best or best[(s, t)][3] > rec[3]:
                            best[(s, t)] = rec
                start, length = i, 0.0

    coords = {v: (k[1], k[0]) for k, v in node_id.items()}
    keep = set(coords)
    if largest_component:
        adj: dict[int, list[int]] = defaultdict(list)
        for s, t in best:
            adj[s].append(t)
        keep = _largest_scc(sorted(coords), adj)

    # renumerar de forma compacta y estable
    remap = {old: i + 1 for i, old in enumerate(sorted(keep))}
    signal_nodes: set[int] = set()
    for slat, slon in signals or []:
        cand = min(keep, key=lambda n: haversine_m(slat, slon, *coords[n]), default=None)
        if cand is not None and haversine_m(slat, slon, *coords[cand]) <= SIGNAL_RADIUS_M:
            signal_nodes.add(cand)
    nodes = [[remap[n], round(coords[n][0], 7), round(coords[n][1], 7), n in signal_nodes]
             for n in sorted(keep)]
    edges = []
    for (s, t), rec in sorted(best.items()):
        if s in keep and t in keep:
            edges.append([len(edges) + 1, remap[s], remap[t], *rec[2:]])
    return {"nodes": nodes, "edges": edges}

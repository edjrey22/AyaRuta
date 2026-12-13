"""Motor de ruteo (módulo M5): Dijkstra y A* sobre el grafo vial con pesos dinámicos.

Peso dinámico (ecuación 8 de la tesis):  w(e,t) = t̂(e, t+h) · (1 + λ · s(e,t))  [+ d1 semáforo]
Peso estático: longitud de la arista (ruta más corta en distancia).
"""
from __future__ import annotations

import heapq
import math
from collections.abc import Callable
from dataclasses import dataclass, field

EARTH_R = 6_371_000.0


def haversine_m(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp, dl = p2 - p1, math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * EARTH_R * math.asin(math.sqrt(a))


@dataclass(frozen=True)
class GNode:
    id: int
    lat: float
    lon: float
    name: str = ""
    has_signal: bool = False
    cycle_s: float | None = None
    green_s: float | None = None


@dataclass(frozen=True)
class GEdge:
    id: int
    source: int
    target: int
    length_m: float
    free_speed_kmh: float
    capacity_vph: float
    name: str = ""
    h3_cell: str = ""


@dataclass
class RoadGraph:
    nodes: dict[int, GNode] = field(default_factory=dict)
    edges: dict[int, GEdge] = field(default_factory=dict)
    adj: dict[int, list[GEdge]] = field(default_factory=dict)

    def add_node(self, n: GNode) -> None:
        self.nodes[n.id] = n
        self.adj.setdefault(n.id, [])

    def add_edge(self, e: GEdge) -> None:
        if e.source not in self.nodes or e.target not in self.nodes:
            raise KeyError("los extremos de la arista deben existir")
        self.edges[e.id] = e
        self.adj.setdefault(e.source, []).append(e)

    @property
    def max_speed_ms(self) -> float:
        return max((e.free_speed_kmh for e in self.edges.values()), default=30.0) / 3.6

    def nearest_node(self, lat: float, lon: float) -> GNode:
        if not self.nodes:
            raise ValueError("grafo vacío")
        return min(self.nodes.values(), key=lambda n: haversine_m(lat, lon, n.lat, n.lon))


WeightFn = Callable[[GEdge], float]


@dataclass
class PathResult:
    node_ids: list[int]
    edge_ids: list[int]
    cost: float
    expanded: int


def shortest_path(
    g: RoadGraph,
    source: int,
    target: int,
    weight: WeightFn,
    heuristic: Callable[[int], float] | None = None,
) -> PathResult | None:
    """A* (o Dijkstra si `heuristic` es None). Pesos no negativos; devuelve None si no hay ruta."""
    if source not in g.nodes or target not in g.nodes:
        raise KeyError("nodo inexistente")
    h = heuristic or (lambda _n: 0.0)
    dist: dict[int, float] = {source: 0.0}
    prev: dict[int, tuple[int, int]] = {}
    pq: list[tuple[float, float, int]] = [(h(source), 0.0, source)]
    closed: set[int] = set()
    expanded = 0
    while pq:
        _, d, u = heapq.heappop(pq)
        if u in closed:
            continue
        closed.add(u)
        expanded += 1
        if u == target:
            break
        for e in g.adj.get(u, []):
            w = weight(e)
            if w < 0:
                raise ValueError("peso negativo")
            if math.isinf(w):
                continue  # arista intransitable (cierre total)
            nd = d + w
            if nd < dist.get(e.target, math.inf):
                dist[e.target] = nd
                prev[e.target] = (u, e.id)
                heapq.heappush(pq, (nd + h(e.target), nd, e.target))
    if target not in dist:
        return None
    nodes, edges = [target], []
    cur = target
    while cur != source:
        p, eid = prev[cur]
        edges.append(eid)
        nodes.append(p)
        cur = p
    nodes.reverse()
    edges.reverse()
    return PathResult(nodes, edges, dist[target], expanded)


def time_heuristic(g: RoadGraph, target: int) -> Callable[[int], float]:
    """Heurística admisible: distancia en línea recta / velocidad máxima de la red."""
    t = g.nodes[target]
    vmax = g.max_speed_ms

    def h(n: int) -> float:
        nd = g.nodes[n]
        return haversine_m(nd.lat, nd.lon, t.lat, t.lon) / vmax

    return h


def distance_heuristic(g: RoadGraph, target: int) -> Callable[[int], float]:
    t = g.nodes[target]
    return lambda n: haversine_m(g.nodes[n].lat, g.nodes[n].lon, t.lat, t.lon)

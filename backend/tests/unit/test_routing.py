import math

import pytest

from app.domain.traffic.routing import (
    GEdge,
    GNode,
    RoadGraph,
    distance_heuristic,
    haversine_m,
    shortest_path,
    time_heuristic,
)

pytestmark = pytest.mark.unit


def grid(n=4, step=0.001):
    g = RoadGraph()
    k = 1
    for r in range(n):
        for c in range(n):
            g.add_node(GNode(r * n + c, -13.16 - r * step, -74.22 + c * step))
    for r in range(n):
        for c in range(n):
            u = r * n + c
            for dr, dc in ((0, 1), (1, 0), (0, -1), (-1, 0)):
                rr, cc = r + dr, c + dc
                if 0 <= rr < n and 0 <= cc < n:
                    v = rr * n + cc
                    a, b = g.nodes[u], g.nodes[v]
                    g.add_edge(GEdge(k, u, v, haversine_m(a.lat, a.lon, b.lat, b.lon), 36, 800))
                    k += 1
    return g


def test_haversine_one_millidegree_lat_is_about_111m():
    assert haversine_m(0, 0, 0.001, 0) == pytest.approx(111.2, abs=0.5)


def test_dijkstra_finds_manhattan_shortest_path():
    g = grid()
    res = shortest_path(g, 0, 15, lambda e: e.length_m)
    assert res.node_ids[0] == 0 and res.node_ids[-1] == 15
    assert len(res.edge_ids) == 6


def test_astar_matches_dijkstra_cost_and_expands_fewer_nodes():
    g = grid(8)
    d = shortest_path(g, 0, 63, lambda e: e.length_m)
    a = shortest_path(g, 0, 63, lambda e: e.length_m, distance_heuristic(g, 63))
    assert a.cost == pytest.approx(d.cost)
    assert a.expanded <= d.expanded


def test_dynamic_weights_avoid_congested_edge():
    g = grid(3)
    congested = {e.id for e in g.edges.values() if (e.source, e.target) in {(0, 1), (1, 2)}}
    w = lambda e: e.length_m * (50 if e.id in congested else 1)  # noqa: E731
    res = shortest_path(g, 0, 2, w)
    assert not congested & set(res.edge_ids)


def test_infinite_weight_edges_are_impassable():
    g = RoadGraph()
    g.add_node(GNode(1, 0, 0))
    g.add_node(GNode(2, 0, 0.001))
    g.add_edge(GEdge(1, 1, 2, 100, 30, 800))
    assert shortest_path(g, 1, 2, lambda e: math.inf) is None


def test_negative_weight_raises():
    g = grid(2)
    with pytest.raises(ValueError):
        shortest_path(g, 0, 3, lambda e: -1)


def test_unknown_node_raises():
    with pytest.raises(KeyError):
        shortest_path(grid(2), 0, 99, lambda e: 1)


def test_time_heuristic_is_admissible():
    g = grid(5)
    h = time_heuristic(g, 24)
    exact = shortest_path(g, 0, 24, lambda e: e.length_m / (e.free_speed_kmh / 3.6))
    assert h(0) <= exact.cost


def test_nearest_node():
    g = grid(3)
    assert g.nearest_node(-13.1601, -74.2201).id == 0


def test_add_edge_requires_nodes():
    g = RoadGraph()
    with pytest.raises(KeyError):
        g.add_edge(GEdge(1, 1, 2, 1, 1, 1))

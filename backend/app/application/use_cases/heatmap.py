"""Casos de uso del mapa de calor H3 + Getis-Ord Gi* y de los puntos críticos DBSCAN (spec 002)."""
from __future__ import annotations

from collections import defaultdict

from app.application.edge_states import HEATMAP_NS, EdgeStateService
from app.application.ports import Cache, Clock, RoadNetworkRepository
from app.domain.traffic import spatial


class BuildHeatmap:
    def __init__(self, network: RoadNetworkRepository, edge_states: EdgeStateService, cache: Cache,
                 clock: Clock, ttl_s: int = 60):
        self.network, self.edge_states, self.cache, self.clock, self.ttl_s = (
            network, edge_states, cache, clock, ttl_s)

    def compute(self, res: int) -> dict:
        g = self.network.load_graph()
        st = self.edge_states.states(15)
        acc: dict[str, list[float]] = defaultdict(list)
        for e in g.edges.values():
            a, b = g.nodes[e.source], g.nodes[e.target]
            acc[spatial.cell_of((a.lat + b.lat) / 2, (a.lon + b.lon) / 2, res)].append(min(st[str(e.id)]["vc"], 2.0))
        values = {c: sum(v) / len(v) for c, v in acc.items()}
        z = spatial.getis_ord_gi_star(values, k=1)
        cells = [{"h3": c, "congestion": round(values[c], 3), "z": round(z[c], 3),
                  "class": spatial.classify_z(z[c]),
                  "boundary": [[round(lat, 6), round(lon, 6)] for lat, lon in spatial.cell_boundary(c)]}
                 for c in values]
        cells.sort(key=lambda x: -x["z"])
        return {"resolution": res, "generated_at": self.clock.now().isoformat(), "cells": cells}

    def execute(self, res: int) -> tuple[dict, bool]:
        """Devuelve (mapa, acierto_de_caché)."""
        return self.cache.get_or_set(HEATMAP_NS, (res,), self.ttl_s, lambda: self.compute(res))


class FindHotspots:
    def __init__(self, heatmap: BuildHeatmap, default_res: int = 10):
        self.heatmap, self.default_res = heatmap, default_res

    def execute(self, eps_m: float = 250, min_samples: int = 2, z_min: float = 1.645) -> dict:
        hm, _ = self.heatmap.execute(self.default_res)
        hot = [c for c in hm["cells"] if c["z"] >= z_min]
        pts = [(sum(p[0] for p in c["boundary"]) / len(c["boundary"]),
                sum(p[1] for p in c["boundary"]) / len(c["boundary"])) for c in hot]
        labels = spatial.dbscan(pts, eps_m, min_samples)
        clusters = spatial.clusters_from_labels(pts, labels)
        return {"eps_m": eps_m, "min_samples": min_samples, "clusters": [{
            "id": cl.label, "lat": round(cl.lat, 6), "lon": round(cl.lon, 6), "cells": len(cl.members),
            "mean_z": round(sum(hot[i]["z"] for i in cl.members) / len(cl.members), 3),
            "h3": [hot[i]["h3"] for i in cl.members]} for cl in clusters], "noise": labels.count(-1)}

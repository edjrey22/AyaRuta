"""Servicios de aplicación que orquestan los módulos M2–M5 sobre los datos persistidos."""
from __future__ import annotations

import time
from collections import defaultdict
from datetime import UTC, datetime, timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.errors import NoRouteError
from app.models import Alert, Edge, Node, TrafficObservation, TripLog
from app.services import spatial
from app.services.bpr import free_flow_time_s, hcm_uniform_delay_s
from app.services.cache import Cache
from app.services.forecast import forecast_edge
from app.services.routing import (
    GEdge,
    GNode,
    RoadGraph,
    distance_heuristic,
    shortest_path,
    time_heuristic,
)

_GRAPH: dict[str, RoadGraph] = {}


def load_graph(db: Session, refresh: bool = False) -> RoadGraph:
    """El grafo vial cambia poco: se mantiene en memoria de cada réplica (caché L1)."""
    if "g" in _GRAPH and not refresh:
        return _GRAPH["g"]
    g = RoadGraph()
    for n in db.scalars(select(Node)):
        g.add_node(GNode(n.id, n.lat, n.lon, n.name, n.has_signal, n.signal_cycle_s, n.signal_green_s))
    for e in db.scalars(select(Edge)):
        g.add_edge(GEdge(e.id, e.source_id, e.target_id, e.length_m, e.free_speed_kmh,
                         e.capacity_vph, e.name, e.h3_cell))
    _GRAPH["g"] = g
    return g


def clear_graph_cache() -> None:
    _GRAPH.clear()


def _aware(dt: datetime) -> datetime:
    return dt if dt.tzinfo else dt.replace(tzinfo=UTC)


class TrafficService:
    def __init__(self, db: Session, cache: Cache, settings: Settings, now: datetime | None = None):
        self.db, self.cache, self.s = db, cache, settings
        self.now = now or datetime.now(UTC)

    # ---------- estado y pronóstico por arista ----------
    def alert_severity_by_edge(self) -> dict[int, float]:
        q = select(Alert).where(Alert.status == "activa", Alert.edge_id.is_not(None))
        sev: dict[int, float] = defaultdict(float)
        for a in self.db.scalars(q):
            start, end = _aware(a.starts_at), _aware(a.ends_at) if a.ends_at else None
            if start <= self.now + timedelta(hours=1) and (end is None or end >= self.now):
                sev[a.edge_id] = max(sev[a.edge_id], a.severity)
        return dict(sev)

    def _history(self, hours: int = 24 * 7) -> dict[int, list[tuple[datetime, float]]]:
        since = self.now - timedelta(hours=hours)
        q = select(TrafficObservation.edge_id, TrafficObservation.observed_at,
                   TrafficObservation.volume_vph).where(TrafficObservation.observed_at >= since)
        hist: dict[int, list[tuple[datetime, float]]] = defaultdict(list)
        for eid, ts, vol in self.db.execute(q):
            hist[eid].append((_aware(ts), vol))
        return hist

    def _compute_edge_states(self, horizon_min: int) -> dict[str, dict]:
        g = load_graph(self.db)
        hist = self._history()
        sev = self.alert_severity_by_edge()
        out: dict[str, dict] = {}
        for e in g.edges.values():
            s_e = sev.get(e.id, 0.0)
            fc = forecast_edge(hist.get(e.id, []), self.now, e.length_m, e.free_speed_kmh,
                               e.capacity_vph, s_e, horizons=(horizon_min,),
                               alpha=self.s.bpr_alpha, beta=self.s.bpr_beta)[0]
            out[str(e.id)] = {
                "vol": fc.volume_vph, "cap": fc.capacity_eff_vph,
                "vc": round(min(fc.vc, 9.99), 3), "tt": round(min(fc.travel_time_s, 1e9), 2),
                "t0": round(fc.free_flow_s, 2), "sev": s_e,
            }
        return out

    def edge_states(self, horizon_min: int = 15) -> dict[str, dict]:
        val, _ = self.cache.get_or_set("edgestate", (horizon_min,), self.s.cache_ttl_forecast_s,
                                       lambda: self._compute_edge_states(horizon_min))
        return val

    # ---------- ruteo (M5) ----------
    def _signal_delay(self, g: RoadGraph, node_id: int, vc: float) -> float:
        n = g.nodes[node_id]
        if n.has_signal and n.cycle_s and n.green_s:
            return hcm_uniform_delay_s(n.cycle_s, n.green_s, vc)
        return 0.0

    def _evaluate(self, g: RoadGraph, edge_ids: list[int], st: dict[str, dict]) -> dict:
        dist = tt = t0 = sat_len = 0.0
        for eid in edge_ids:
            e, s = g.edges[eid], st[str(eid)]
            dist += e.length_m
            tt += s["tt"] + self._signal_delay(g, e.target, s["vc"])
            t0 += free_flow_time_s(e.length_m, e.free_speed_kmh)
            if s["vc"] >= self.s.saturation_threshold:
                sat_len += e.length_m
        return {"distance_m": round(dist, 1), "eta_s": round(tt, 1), "free_flow_s": round(t0, 1),
                "delay_s": round(tt - t0, 1), "tti": round(tt / t0, 3) if t0 else 1.0,
                "saturated_pct": round(100 * sat_len / dist, 1) if dist else 0.0}

    def route(self, o_lat: float, o_lon: float, d_lat: float, d_lon: float, mode: str = "dynamic",
              depart_in_min: int = 0, user_id: int | None = None) -> dict:
        t_start = time.perf_counter()
        g = load_graph(self.db)
        src, dst = g.nearest_node(o_lat, o_lon), g.nearest_node(d_lat, d_lon)
        horizon = min((h for h in (15, 30, 60) if h >= depart_in_min), default=60)
        st = self.edge_states(horizon)
        lam = self.s.alert_penalty_lambda

        def w_dyn(e: GEdge) -> float:
            s = st[str(e.id)]
            if s["cap"] <= 0:
                return float("inf")
            return s["tt"] * (1 + lam * s["sev"]) + self._signal_delay(g, e.target, s["vc"])

        def w_static(e: GEdge) -> float:
            return e.length_m

        dyn = shortest_path(g, src.id, dst.id, w_dyn, time_heuristic(g, dst.id))
        sta = shortest_path(g, src.id, dst.id, w_static, distance_heuristic(g, dst.id))
        chosen = dyn if mode == "dynamic" else sta
        if chosen is None:
            raise NoRouteError("No existe una ruta transitable entre el origen y el destino")
        metrics = self._evaluate(g, chosen.edge_ids, st)
        comparison = None
        if dyn and sta:
            m_s, m_d = self._evaluate(g, sta.edge_ids, st), self._evaluate(g, dyn.edge_ids, st)
            saving = 100 * (m_s["eta_s"] - m_d["eta_s"]) / m_s["eta_s"] if m_s["eta_s"] else 0
            comparison = {"static_eta_s": m_s["eta_s"], "dynamic_eta_s": m_d["eta_s"],
                          "saving_pct": round(saving, 1),
                          "static_saturated_pct": m_s["saturated_pct"],
                          "dynamic_saturated_pct": m_d["saturated_pct"]}
        avoided = [int(k) for k, v in st.items() if v["sev"] > 0 and int(k) not in chosen.edge_ids]
        compute_ms = round((time.perf_counter() - t_start) * 1000, 2)
        result = {
            "mode": mode, "horizon_min": horizon,
            "origin_node": src.id, "destination_node": dst.id,
            "path": [{"lat": g.nodes[n].lat, "lon": g.nodes[n].lon} for n in chosen.node_ids],
            "edges": [{"id": eid, "name": g.edges[eid].name, "vc": st[str(eid)]["vc"]}
                      for eid in chosen.edge_ids],
            **metrics, "alerts_avoided": len(avoided), "compute_ms": compute_ms,
            "comparison": comparison,
        }
        self.db.add(TripLog(user_id=user_id, mode=mode, origin_lat=o_lat, origin_lon=o_lon,
                            dest_lat=d_lat, dest_lon=d_lon, distance_m=metrics["distance_m"],
                            eta_s=metrics["eta_s"], free_flow_s=metrics["free_flow_s"],
                            saturated_pct=metrics["saturated_pct"], compute_ms=compute_ms))
        self.db.commit()
        return result

    # ---------- mapas de calor (M3) ----------
    def _compute_heatmap(self, res: int) -> dict:
        g = load_graph(self.db)
        st = self.edge_states(15)
        acc: dict[str, list[float]] = defaultdict(list)
        for e in g.edges.values():
            a, b = g.nodes[e.source], g.nodes[e.target]
            cell = spatial.cell_of((a.lat + b.lat) / 2, (a.lon + b.lon) / 2, res)
            acc[cell].append(min(st[str(e.id)]["vc"], 2.0))
        values = {c: sum(v) / len(v) for c, v in acc.items()}
        z = spatial.getis_ord_gi_star(values, k=1)
        cells = [{
            "h3": c, "congestion": round(values[c], 3), "z": round(z[c], 3),
            "class": spatial.classify_z(z[c]),
            "boundary": [[lat, lon] for lat, lon in spatial.cell_boundary(c)],
        } for c in values]
        cells.sort(key=lambda x: -x["z"])
        return {"resolution": res, "generated_at": self.now.isoformat(), "cells": cells}

    def heatmap(self, res: int | None = None) -> tuple[dict, bool]:
        res = res or self.s.h3_resolution
        return self.cache.get_or_set("heatmap", (res,), self.s.cache_ttl_heatmap_s,
                                     lambda: self._compute_heatmap(res))

    def hotspots(self, eps_m: float = 250, min_samples: int = 2, z_min: float = 1.645) -> dict:
        hm, _ = self.heatmap()
        hot = [c for c in hm["cells"] if c["z"] >= z_min]
        pts = []
        for c in hot:
            lat = sum(p[0] for p in c["boundary"]) / len(c["boundary"])
            lon = sum(p[1] for p in c["boundary"]) / len(c["boundary"])
            pts.append((lat, lon))
        labels = spatial.dbscan(pts, eps_m, min_samples)
        clusters = spatial.clusters_from_labels(pts, labels)
        return {"eps_m": eps_m, "min_samples": min_samples, "clusters": [{
            "id": cl.label, "lat": round(cl.lat, 6), "lon": round(cl.lon, 6), "cells": len(cl.members),
            "mean_z": round(sum(hot[i]["z"] for i in cl.members) / len(cl.members), 3),
            "h3": [hot[i]["h3"] for i in cl.members]} for cl in clusters],
            "noise": labels.count(-1)}

    def forecast_for_edge(self, edge_id: int) -> dict:
        g = load_graph(self.db)
        e = g.edges.get(edge_id)
        if e is None:
            from app.core.errors import NotFoundError
            raise NotFoundError(f"Arista {edge_id} no existe")
        hist = self._history().get(edge_id, [])
        sev = self.alert_severity_by_edge().get(edge_id, 0.0)
        fcs = forecast_edge(hist, self.now, e.length_m, e.free_speed_kmh, e.capacity_vph, sev,
                            alpha=self.s.bpr_alpha, beta=self.s.bpr_beta)
        return {"edge_id": edge_id, "name": e.name, "alert_severity": sev, "forecasts": [
            {"horizon_min": f.horizon_min, "volume_vph": f.volume_vph,
             "capacity_eff_vph": f.capacity_eff_vph, "vc": round(min(f.vc, 9.99), 3),
             "travel_time_s": round(min(f.travel_time_s, 1e9), 1),
             "free_flow_s": round(f.free_flow_s, 1)} for f in fcs]}

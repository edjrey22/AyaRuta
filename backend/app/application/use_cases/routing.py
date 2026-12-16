"""Caso de uso: calcular la ruta dinámica o estática y compararlas (spec 001, RF-03/RF-04)."""
from __future__ import annotations

import time
from dataclasses import dataclass

from app.application.edge_states import EdgeStateService
from app.application.ports import CrashRepository, RoadNetworkRepository, TripLogRepository
from app.domain.entities import RouteMode, TripRecord
from app.domain.errors import NoRouteError
from app.domain.traffic.bpr import free_flow_time_s, hcm_uniform_delay_s
from app.domain.traffic.parameters import TrafficParameters
from app.domain.traffic.risk import crashes_near_path
from app.domain.traffic.routing import GEdge, RoadGraph, distance_heuristic, shortest_path, time_heuristic


@dataclass(frozen=True)
class RouteQuery:
    origin_lat: float
    origin_lon: float
    dest_lat: float
    dest_lon: float
    mode: RouteMode = RouteMode.DYNAMIC
    depart_in_min: int = 0
    user_id: int | None = None


class RouteEvaluator:
    """Métricas de un recorrido: distancia, ETA, demora, TTI y % de longitud saturada."""

    def __init__(self, graph: RoadGraph, states: dict[str, dict], params: TrafficParameters):
        self.g, self.st, self.p = graph, states, params

    def signal_delay(self, node_id: int, vc: float) -> float:
        n = self.g.nodes[node_id]
        if n.has_signal and n.cycle_s and n.green_s:
            return hcm_uniform_delay_s(n.cycle_s, n.green_s, vc)
        return 0.0

    def dynamic_weight(self, e: GEdge) -> float:
        """Ecuación 8: w(e) = t̂(e, t+h) · (1 + λ·s(e)) + demora del semáforo."""
        s = self.st[str(e.id)]
        if s["cap"] <= 0:
            return float("inf")
        return s["tt"] * (1 + self.p.alert_penalty_lambda * s["sev"]) + self.signal_delay(e.target, s["vc"])

    def evaluate(self, edge_ids: list[int]) -> dict:
        dist = tt = t0 = sat_len = 0.0
        for eid in edge_ids:
            e, s = self.g.edges[eid], self.st[str(eid)]
            dist += e.length_m
            tt += s["tt"] + self.signal_delay(e.target, s["vc"])
            t0 += free_flow_time_s(e.length_m, e.free_speed_kmh)
            if s["vc"] >= self.p.saturation_threshold:
                sat_len += e.length_m
        return {"distance_m": round(dist, 1), "eta_s": round(tt, 1), "free_flow_s": round(t0, 1),
                "delay_s": round(tt - t0, 1), "tti": round(tt / t0, 3) if t0 else 1.0,
                "saturated_pct": round(100 * sat_len / dist, 1) if dist else 0.0}


class PlanRoute:
    def __init__(self, network: RoadNetworkRepository, edge_states: EdgeStateService,
                 trips: TripLogRepository, params: TrafficParameters, crashes: CrashRepository | None = None):
        self.network, self.edge_states, self.trips, self.params = network, edge_states, trips, params
        self.crashes = crashes

    def execute(self, q: RouteQuery) -> dict:
        t_start = time.perf_counter()
        g = self.network.load_graph()
        src, dst = g.nearest_node(q.origin_lat, q.origin_lon), g.nearest_node(q.dest_lat, q.dest_lon)
        horizon = self.params.horizon_for(q.depart_in_min)
        st = self.edge_states.states(horizon)
        ev = RouteEvaluator(g, st, self.params)
        dyn = shortest_path(g, src.id, dst.id, ev.dynamic_weight, time_heuristic(g, dst.id))
        sta = shortest_path(g, src.id, dst.id, lambda e: e.length_m, distance_heuristic(g, dst.id))
        chosen = dyn if q.mode == RouteMode.DYNAMIC else sta
        if chosen is None:
            raise NoRouteError("No existe una ruta transitable entre el origen y el destino")
        metrics = ev.evaluate(chosen.edge_ids)
        comparison = None
        if dyn and sta:
            m_s, m_d = ev.evaluate(sta.edge_ids), ev.evaluate(dyn.edge_ids)
            saving = 100 * (m_s["eta_s"] - m_d["eta_s"]) / m_s["eta_s"] if m_s["eta_s"] else 0
            comparison = {"static_eta_s": m_s["eta_s"], "dynamic_eta_s": m_d["eta_s"],
                          "saving_pct": round(saving, 1),
                          "static_saturated_pct": m_s["saturated_pct"],
                          "dynamic_saturated_pct": m_d["saturated_pct"]}
        on_route = set(chosen.edge_ids)
        avoided = [k for k, v in st.items() if v["sev"] > 0 and int(k) not in on_route]
        path = [(g.nodes[n].lat, g.nodes[n].lon) for n in chosen.node_ids]
        near = crashes_near_path(path, self.crashes.all()) if self.crashes else []
        compute_ms = round((time.perf_counter() - t_start) * 1000, 2)
        self.trips.add(TripRecord(mode=q.mode, origin_lat=q.origin_lat, origin_lon=q.origin_lon,
                                  dest_lat=q.dest_lat, dest_lon=q.dest_lon, distance_m=metrics["distance_m"],
                                  eta_s=metrics["eta_s"], free_flow_s=metrics["free_flow_s"],
                                  saturated_pct=metrics["saturated_pct"], compute_ms=compute_ms,
                                  user_id=q.user_id))
        return {
            "mode": q.mode.value, "horizon_min": horizon, "origin_node": src.id, "destination_node": dst.id,
            "path": [{"lat": la, "lon": lo} for la, lo in path],
            "edges": [{"id": eid, "name": g.edges[eid].name, "vc": st[str(eid)]["vc"]} for eid in chosen.edge_ids],
            **metrics, "alerts_avoided": len(avoided), "compute_ms": compute_ms, "comparison": comparison,
            "fatal_crashes_nearby": len(near),
        }

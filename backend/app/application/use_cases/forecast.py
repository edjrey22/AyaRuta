"""Caso de uso: pronóstico del tiempo de viaje de una arista a 15, 30 y 60 min (RF-08)."""
from __future__ import annotations

from app.application.edge_states import EdgeStateService
from app.application.ports import Clock, RoadNetworkRepository
from app.domain.errors import NotFoundError
from app.domain.traffic.parameters import HORIZONS_MIN, TrafficParameters


class ForecastEdge:
    def __init__(self, network: RoadNetworkRepository, edge_states: EdgeStateService, clock: Clock,
                 params: TrafficParameters):
        self.network, self.edge_states, self.clock, self.params = network, edge_states, clock, params

    def execute(self, edge_id: int) -> dict:
        e = self.network.load_graph().edges.get(edge_id)
        if e is None:
            raise NotFoundError(f"Arista {edge_id} no existe")
        hist = self.edge_states.history().get(edge_id, [])
        sev = self.edge_states.severity_by_edge().get(edge_id, 0.0)
        fcs = [self.edge_states.forecast(edge_id, hist, sev, (h,))[0] for h in HORIZONS_MIN]
        return {"edge_id": edge_id, "name": e.name, "alert_severity": sev, "forecasts": [
            {"horizon_min": f.horizon_min, "volume_vph": f.volume_vph, "capacity_eff_vph": f.capacity_eff_vph,
             "vc": round(min(f.vc, 9.99), 3), "travel_time_s": round(min(f.travel_time_s, 1e9), 1),
             "free_flow_s": round(f.free_flow_s, 1)} for f in fcs]}

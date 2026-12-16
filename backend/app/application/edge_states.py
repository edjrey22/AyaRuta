"""Estado pronosticado de cada arista (volumen, v/c, tiempo de viaje y severidad de avisos).

Lo comparten los casos de uso de ruteo y de mapa de calor; se guarda en caché (cache-aside) porque
recalcularlo para toda la red cuesta cientos de milisegundos.
"""
from __future__ import annotations

from collections import defaultdict
from datetime import timedelta

from app.application.ports import (
    AlertRepository,
    Cache,
    Clock,
    ObservationRepository,
    RoadNetworkRepository,
    VolumeModel,
    WeatherProvider,
)
from app.domain.traffic.forecast import EdgeForecast, SeasonalBlendModel, forecast_edge
from app.domain.traffic.parameters import TrafficParameters

EDGE_STATE_NS = "edgestate"
HEATMAP_NS = "heatmap"
TRAFFIC_NAMESPACES = (EDGE_STATE_NS, HEATMAP_NS)


class EdgeStateService:
    def __init__(self, network: RoadNetworkRepository, observations: ObservationRepository,
                 alerts: AlertRepository, cache: Cache, clock: Clock, params: TrafficParameters,
                 ttl_s: int = 120, model: VolumeModel | None = None, weather: WeatherProvider | None = None):
        self.network, self.observations, self.alerts = network, observations, alerts
        self.cache, self.clock, self.params, self.ttl_s = cache, clock, params, ttl_s
        self.model = model or SeasonalBlendModel()
        self.weather = weather

    def severity_by_edge(self) -> dict[int, float]:
        now = self.clock.now()
        sev: dict[int, float] = defaultdict(float)
        for a in self.alerts.active():
            if a.is_effective(now):
                sev[a.edge_id] = max(sev[a.edge_id], a.severity)
        return dict(sev)

    def history(self) -> dict[int, list]:
        return self.observations.history_since(self.clock.now() - timedelta(hours=self.params.history_hours))

    def capacity_factor(self, horizon_min: int = 0) -> float:
        """Factor de capacidad por clima a la hora pronosticada (1.0 sin proveedor de clima)."""
        if self.weather is None:
            return 1.0
        return self.weather.capacity_factor(self.clock.now() + timedelta(minutes=horizon_min))

    def forecast(self, edge_id: int, history: list, severity: float,
                 horizons: tuple[int, ...]) -> list[EdgeForecast]:
        e = self.network.load_graph().edges[edge_id]
        return forecast_edge(history, self.clock.now(), e.length_m, e.free_speed_kmh, e.capacity_vph, severity,
                             model=self.model, horizons=horizons, alpha=self.params.bpr_alpha,
                             beta=self.params.bpr_beta, capacity_factor=self.capacity_factor(horizons[0]))

    def compute(self, horizon_min: int) -> dict[str, dict]:
        g = self.network.load_graph()
        hist, sev, now, p = self.history(), self.severity_by_edge(), self.clock.now(), self.params
        factor = self.capacity_factor(horizon_min)
        out: dict[str, dict] = {}
        for e in g.edges.values():
            s_e = sev.get(e.id, 0.0)
            fc = forecast_edge(hist.get(e.id, []), now, e.length_m, e.free_speed_kmh, e.capacity_vph, s_e,
                               model=self.model, horizons=(horizon_min,), alpha=p.bpr_alpha, beta=p.bpr_beta,
                               capacity_factor=factor)[0]
            out[str(e.id)] = {"vol": fc.volume_vph, "cap": fc.capacity_eff_vph,
                              "vc": round(min(fc.vc, 9.99), 3), "tt": round(min(fc.travel_time_s, 1e9), 2),
                              "t0": round(fc.free_flow_s, 2), "sev": s_e}
        return out

    def states(self, horizon_min: int = 15) -> dict[str, dict]:
        val, _ = self.cache.get_or_set(EDGE_STATE_NS, (horizon_min,), self.ttl_s,
                                       lambda: self.compute(horizon_min))
        return val

    def invalidate(self) -> None:
        for ns in TRAFFIC_NAMESPACES:
            self.cache.invalidate(ns)

"""Casos de uso de avisos viales interpretados por IA semántica (spec 003)."""
from __future__ import annotations

from dataclasses import dataclass
from datetime import UTC

from app.application.edge_states import TRAFFIC_NAMESPACES
from app.application.ports import AlertRepository, Cache, Clock, RoadNetworkRepository
from app.domain.entities import Alert, AlertStatus
from app.domain.errors import NotFoundError
from app.domain.semantic.extraction import AlertExtractor, normalize
from app.domain.traffic.routing import GEdge, RoadGraph, haversine_m


class EdgeLocator:
    """Georreferencia un aviso: por nombre de vía (gazetteer) y, si hay coordenadas, la arista más cercana."""

    def __init__(self, graph: RoadGraph):
        self.g = graph

    def _midpoint(self, e: GEdge) -> tuple[float, float]:
        a, b = self.g.nodes[e.source], self.g.nodes[e.target]
        return (a.lat + b.lat) / 2, (a.lon + b.lon) / 2

    def locate(self, location_text: str, lat: float | None, lon: float | None) -> GEdge | None:
        edges = list(self.g.edges.values())
        target = normalize(location_text) if location_text else ""
        named = [e for e in edges if target and normalize(e.name) == target]
        if lat is None or lon is None:
            return named[len(named) // 2] if named else None
        cand = named or edges
        return min(cand, key=lambda e: haversine_m(lat, lon, *self._midpoint(e)), default=None)


@dataclass(frozen=True)
class ReportAlertCommand:
    text: str
    user_id: int
    lat: float | None = None
    lon: float | None = None


class ReportAlert:
    def __init__(self, alerts: AlertRepository, network: RoadNetworkRepository, extractor: AlertExtractor,
                 cache: Cache, clock: Clock):
        self.alerts, self.network, self.extractor = alerts, network, extractor
        self.cache, self.clock = cache, clock

    def execute(self, cmd: ReportAlertCommand) -> Alert:
        now = self.clock.now()
        parsed = self.extractor.extract(cmd.text, now)
        edge = EdgeLocator(self.network.load_graph()).locate(parsed.location_text, cmd.lat, cmd.lon)
        alert = Alert(raw_text=cmd.text, category=parsed.category, severity=parsed.severity,
                      location_text=parsed.location_text or (edge.name if edge else ""),
                      edge_id=edge.id if edge else None, lat=cmd.lat, lon=cmd.lon,
                      # se persiste siempre en UTC
                      starts_at=(parsed.starts_at or now).astimezone(UTC),
                      ends_at=parsed.ends_at.astimezone(UTC) if parsed.ends_at else None,
                      confidence=parsed.confidence, source=parsed.extractor, created_by=cmd.user_id)
        alert.decide_initial_status()
        saved = self.alerts.add(alert)
        for ns in TRAFFIC_NAMESPACES:
            self.cache.invalidate(ns)
        return saved


class ListAlerts:
    def __init__(self, alerts: AlertRepository):
        self.alerts = alerts

    def execute(self, status: AlertStatus | None = None, limit: int = 50) -> list[Alert]:
        return self.alerts.list(status, limit)


class ChangeAlertStatus:
    def __init__(self, alerts: AlertRepository, cache: Cache):
        self.alerts, self.cache = alerts, cache

    def execute(self, alert_id: int, status: AlertStatus) -> Alert:
        a = self.alerts.set_status(alert_id, status)
        if a is None:
            raise NotFoundError("Aviso no encontrado")
        for ns in TRAFFIC_NAMESPACES:
            self.cache.invalidate(ns)
        return a

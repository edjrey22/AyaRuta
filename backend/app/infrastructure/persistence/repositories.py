"""Repositorios SQLAlchemy: implementan los puertos de persistencia de la capa de aplicación.

Traducen entre el modelo persistente (ORM) y las entidades del dominio, de modo que ni el dominio ni
los casos de uso conocen SQLAlchemy.
"""
from __future__ import annotations

from collections import defaultdict
from collections.abc import Sequence
from datetime import UTC, datetime

from sqlalchemy import func, insert, select
from sqlalchemy.orm import Session

from app.domain import entities as d
from app.domain.traffic.routing import GEdge, GNode, RoadGraph
from app.infrastructure.persistence import models as m


def _aware(dt: datetime | None) -> datetime | None:
    return dt if dt is None or dt.tzinfo else dt.replace(tzinfo=UTC)


class SqlUserRepository:
    def __init__(self, db: Session):
        self.db = db

    @staticmethod
    def _to_entity(u: m.User) -> d.User:
        return d.User(id=u.id, email=u.email, full_name=u.full_name, password_hash=u.password_hash,
                      role=d.Role(u.role), is_active=u.is_active)

    def get(self, user_id: int) -> d.User | None:
        u = self.db.get(m.User, user_id)
        return self._to_entity(u) if u else None

    def get_by_email(self, email: str) -> d.User | None:
        u = self.db.scalar(select(m.User).where(m.User.email == email))
        return self._to_entity(u) if u else None

    def add(self, user: d.User) -> d.User:
        row = m.User(email=user.email, full_name=user.full_name, password_hash=user.password_hash,
                     role=user.role.value, is_active=user.is_active)
        self.db.add(row)
        self.db.commit()
        return self._to_entity(row)


class SqlFavoriteRepository:
    def __init__(self, db: Session):
        self.db = db

    @staticmethod
    def _to_entity(f: m.Favorite) -> d.Favorite:
        return d.Favorite(id=f.id, user_id=f.user_id, label=f.label, lat=f.lat, lon=f.lon)

    def list_for(self, user_id: int) -> list[d.Favorite]:
        return [self._to_entity(f) for f in self.db.scalars(select(m.Favorite).where(m.Favorite.user_id == user_id))]

    def get(self, fav_id: int) -> d.Favorite | None:
        f = self.db.get(m.Favorite, fav_id)
        return self._to_entity(f) if f else None

    def add(self, fav: d.Favorite) -> d.Favorite:
        row = m.Favorite(user_id=fav.user_id, label=fav.label, lat=fav.lat, lon=fav.lon)
        self.db.add(row)
        self.db.commit()
        return self._to_entity(row)

    def delete(self, fav_id: int) -> None:
        row = self.db.get(m.Favorite, fav_id)
        if row:
            self.db.delete(row)
            self.db.commit()


class SqlAlertRepository:
    def __init__(self, db: Session):
        self.db = db

    @staticmethod
    def _to_entity(a: m.Alert) -> d.Alert:
        return d.Alert(id=a.id, raw_text=a.raw_text, category=a.category, severity=a.severity,
                       status=d.AlertStatus(a.status), location_text=a.location_text, edge_id=a.edge_id,
                       lat=a.lat, lon=a.lon, starts_at=_aware(a.starts_at), ends_at=_aware(a.ends_at),
                       confidence=a.confidence, source=a.source, created_by=a.created_by,
                       created_at=_aware(a.created_at))

    def add(self, alert: d.Alert) -> d.Alert:
        row = m.Alert(raw_text=alert.raw_text, category=alert.category, severity=alert.severity,
                      status=alert.status.value, location_text=alert.location_text, edge_id=alert.edge_id,
                      lat=alert.lat, lon=alert.lon, starts_at=alert.starts_at, ends_at=alert.ends_at,
                      confidence=alert.confidence, source=alert.source, created_by=alert.created_by,
                      created_at=alert.created_at)
        self.db.add(row)
        self.db.commit()
        return self._to_entity(row)

    def get(self, alert_id: int) -> d.Alert | None:
        a = self.db.get(m.Alert, alert_id)
        return self._to_entity(a) if a else None

    def list(self, status: d.AlertStatus | None, limit: int) -> list[d.Alert]:
        q = select(m.Alert).order_by(m.Alert.created_at.desc()).limit(limit)
        if status:
            q = q.where(m.Alert.status == status.value)
        return [self._to_entity(a) for a in self.db.scalars(q)]

    def set_status(self, alert_id: int, status: d.AlertStatus) -> d.Alert | None:
        a = self.db.get(m.Alert, alert_id)
        if a is None:
            return None
        a.status = status.value
        self.db.commit()
        return self._to_entity(a)

    def active(self) -> list[d.Alert]:
        q = select(m.Alert).where(m.Alert.status == d.AlertStatus.ACTIVE.value, m.Alert.edge_id.is_not(None))
        return [self._to_entity(a) for a in self.db.scalars(q)]


# El grafo vial cambia poco: cada réplica lo mantiene en memoria (caché L1).
_GRAPH: dict[str, RoadGraph] = {}


def clear_graph_cache() -> None:
    _GRAPH.clear()


class SqlRoadNetworkRepository:
    def __init__(self, db: Session):
        self.db = db

    def load_graph(self) -> RoadGraph:
        if "g" in _GRAPH:
            return _GRAPH["g"]
        g = RoadGraph()
        for n in self.db.scalars(select(m.Node)):
            g.add_node(GNode(n.id, n.lat, n.lon, n.name, n.has_signal, n.signal_cycle_s, n.signal_green_s))
        for e in self.db.scalars(select(m.Edge)):
            g.add_edge(GEdge(e.id, e.source_id, e.target_id, e.length_m, e.free_speed_kmh, e.capacity_vph,
                             e.name, e.h3_cell))
        _GRAPH["g"] = g
        return g

    def edge_ids(self) -> set[int]:
        return set(self.load_graph().edges)

    def street_names(self) -> list[str]:
        return sorted({e.name for e in self.load_graph().edges.values() if e.name})


class SqlObservationRepository:
    def __init__(self, db: Session):
        self.db = db

    def add_many(self, items: Sequence[d.Observation]) -> int:
        if not items:
            return 0
        self.db.execute(insert(m.TrafficObservation), [
            {"edge_id": o.edge_id, "volume_vph": o.volume_vph, "speed_kmh": o.speed_kmh,
             "observed_at": o.observed_at, "source": o.source} for o in items])
        self.db.commit()
        return len(items)

    def history_since(self, since: datetime) -> dict[int, list[tuple[datetime, float]]]:
        q = select(m.TrafficObservation.edge_id, m.TrafficObservation.observed_at,
                   m.TrafficObservation.volume_vph).where(m.TrafficObservation.observed_at >= since)
        hist: dict[int, list[tuple[datetime, float]]] = defaultdict(list)
        for eid, ts, vol in self.db.execute(q):
            hist[eid].append((_aware(ts), vol))
        return hist


class SqlTripLogRepository:
    def __init__(self, db: Session):
        self.db = db

    def add(self, t: d.TripRecord) -> None:
        self.db.add(m.TripLog(user_id=t.user_id, mode=t.mode.value, origin_lat=t.origin_lat,
                              origin_lon=t.origin_lon, dest_lat=t.dest_lat, dest_lon=t.dest_lon,
                              distance_m=t.distance_m, eta_s=t.eta_s, free_flow_s=t.free_flow_s,
                              saturated_pct=t.saturated_pct, compute_ms=t.compute_ms))
        self.db.commit()

    def stats(self, mode: d.RouteMode) -> d.TripStats:
        q = select(func.count(m.TripLog.id), func.avg(m.TripLog.eta_s),
                   func.avg(m.TripLog.eta_s / m.TripLog.free_flow_s), func.avg(m.TripLog.saturated_pct),
                   func.avg(m.TripLog.compute_ms)).where(m.TripLog.mode == mode.value)
        n, eta, tti, sat, ms = self.db.execute(q).one()
        return d.TripStats(trips=n or 0, mean_eta_s=round(eta or 0, 1), mean_tti=round(tti or 0, 3),
                           mean_saturated_pct=round(sat or 0, 1), mean_compute_ms=round(ms or 0, 2))

"""Entidades del dominio de AyaRuta.

Objetos de negocio sin dependencias de framework ni de base de datos. Los repositorios de la
capa de infraestructura las construyen a partir del modelo persistente y viceversa.
"""
from __future__ import annotations

from dataclasses import dataclass, field
from datetime import UTC, datetime, timedelta
from enum import StrEnum


def utcnow() -> datetime:
    return datetime.now(UTC)


class Role(StrEnum):
    DRIVER = "conductor"
    OPERATOR = "operador"
    ADMIN = "admin"


class AlertStatus(StrEnum):
    PENDING = "pendiente"
    ACTIVE = "activa"
    EXPIRED = "expirada"
    DISCARDED = "descartada"


class RouteMode(StrEnum):
    DYNAMIC = "dynamic"
    STATIC = "static"


@dataclass
class User:
    email: str
    full_name: str
    password_hash: str
    role: Role = Role.DRIVER
    is_active: bool = True
    id: int | None = None

    def can(self, *roles: Role) -> bool:
        return self.is_active and self.role in roles


@dataclass
class Favorite:
    user_id: int
    label: str
    lat: float
    lon: float
    id: int | None = None

    def belongs_to(self, user_id: int) -> bool:
        return self.user_id == user_id


# Umbral de confianza a partir del cual un aviso se publica sin revisión humana (spec 003)
AUTO_PUBLISH_CONFIDENCE = 0.5


@dataclass
class Alert:
    raw_text: str
    category: str
    severity: float
    location_text: str
    starts_at: datetime
    confidence: float
    source: str
    status: AlertStatus = AlertStatus.PENDING
    edge_id: int | None = None
    lat: float | None = None
    lon: float | None = None
    ends_at: datetime | None = None
    created_by: int | None = None
    created_at: datetime = field(default_factory=utcnow)
    id: int | None = None

    def decide_initial_status(self) -> None:
        """Regla de negocio: solo se publica sola si es confiable y está georreferenciada."""
        confiable = self.confidence >= AUTO_PUBLISH_CONFIDENCE and self.edge_id is not None
        self.status = AlertStatus.ACTIVE if confiable else AlertStatus.PENDING

    def is_effective(self, now: datetime, lookahead_h: float = 1.0) -> bool:
        """Activa y vigente ahora o dentro de la próxima hora."""
        start = self.starts_at if self.starts_at.tzinfo else self.starts_at.replace(tzinfo=UTC)
        end = self.ends_at
        if end is not None and end.tzinfo is None:
            end = end.replace(tzinfo=UTC)
        return (self.status == AlertStatus.ACTIVE and self.edge_id is not None
                and start <= now + timedelta(hours=lookahead_h) and (end is None or end >= now))


@dataclass(frozen=True)
class Observation:
    edge_id: int
    volume_vph: float
    observed_at: datetime
    speed_kmh: float | None = None
    source: str = "vision"


@dataclass(frozen=True)
class TripRecord:
    mode: RouteMode
    origin_lat: float
    origin_lon: float
    dest_lat: float
    dest_lon: float
    distance_m: float
    eta_s: float
    free_flow_s: float
    saturated_pct: float
    compute_ms: float
    user_id: int | None = None


@dataclass(frozen=True)
class TripStats:
    trips: int
    mean_eta_s: float
    mean_tti: float
    mean_saturated_pct: float
    mean_compute_ms: float

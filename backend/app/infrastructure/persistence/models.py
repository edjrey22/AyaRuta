"""Modelo de datos persistente (ver database/migrations para el DDL de PostgreSQL)."""
from datetime import UTC, datetime

from sqlalchemy import (
    Boolean,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.infrastructure.persistence.base import Base


def utcnow() -> datetime:
    return datetime.now(UTC)


class User(Base):
    __tablename__ = "users"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    email: Mapped[str] = mapped_column(String(160), unique=True, index=True)
    full_name: Mapped[str] = mapped_column(String(120))
    password_hash: Mapped[str] = mapped_column(String(100))
    role: Mapped[str] = mapped_column(String(20), default="conductor")  # conductor | operador | admin
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    favorites: Mapped[list["Favorite"]] = relationship(back_populates="user", cascade="all, delete")


class Node(Base):
    """Intersección del grafo vial (nodo de OpenStreetMap)."""

    __tablename__ = "road_nodes"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    osm_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    name: Mapped[str] = mapped_column(String(120), default="")
    lat: Mapped[float] = mapped_column(Float)
    lon: Mapped[float] = mapped_column(Float)
    has_signal: Mapped[bool] = mapped_column(Boolean, default=False)
    signal_cycle_s: Mapped[float | None] = mapped_column(Float, nullable=True)
    signal_green_s: Mapped[float | None] = mapped_column(Float, nullable=True)


class Edge(Base):
    """Tramo dirigido entre dos intersecciones (arista del grafo)."""

    __tablename__ = "road_edges"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    source_id: Mapped[int] = mapped_column(ForeignKey("road_nodes.id"), index=True)
    target_id: Mapped[int] = mapped_column(ForeignKey("road_nodes.id"), index=True)
    name: Mapped[str] = mapped_column(String(120), default="")
    length_m: Mapped[float] = mapped_column(Float)
    free_speed_kmh: Mapped[float] = mapped_column(Float, default=30.0)
    capacity_vph: Mapped[float] = mapped_column(Float, default=800.0)
    lanes: Mapped[int] = mapped_column(Integer, default=1)
    h3_cell: Mapped[str] = mapped_column(String(16), index=True)
    district: Mapped[str] = mapped_column(String(60), default="Ayacucho")
    __table_args__ = (UniqueConstraint("source_id", "target_id", name="uq_edge_endpoints"),)


class TrafficObservation(Base):
    """Medición del módulo M1/M2 (conteo YOLO11+ByteTrack o simulación SUMO).

    En PostgreSQL esta tabla está particionada por mes (ver V2__particionamiento.sql).
    """

    __tablename__ = "traffic_observations"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    edge_id: Mapped[int] = mapped_column(ForeignKey("road_edges.id"))
    observed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    volume_vph: Mapped[float] = mapped_column(Float)
    speed_kmh: Mapped[float | None] = mapped_column(Float, nullable=True)
    source: Mapped[str] = mapped_column(String(20), default="vision")  # vision | sumo | manual
    __table_args__ = (Index("ix_obs_edge_time", "edge_id", "observed_at"),)


class Alert(Base):
    """Aviso vial interpretado por el módulo de IA semántica (M4)."""

    __tablename__ = "alerts"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    raw_text: Mapped[str] = mapped_column(Text)
    category: Mapped[str] = mapped_column(String(30))  # cierre|marcha|obra|evento|accidente|otro
    severity: Mapped[float] = mapped_column(Float)  # 0..1 (1 = cierre total)
    status: Mapped[str] = mapped_column(String(20), default="activa")  # pendiente|activa|expirada|descartada
    location_text: Mapped[str] = mapped_column(String(160), default="")
    edge_id: Mapped[int | None] = mapped_column(ForeignKey("road_edges.id"), nullable=True)
    lat: Mapped[float | None] = mapped_column(Float, nullable=True)
    lon: Mapped[float | None] = mapped_column(Float, nullable=True)
    starts_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    ends_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    confidence: Mapped[float] = mapped_column(Float, default=0.5)
    source: Mapped[str] = mapped_column(String(30), default="usuario")
    created_by: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    __table_args__ = (Index("ix_alert_status_time", "status", "starts_at"),)


class Favorite(Base):
    __tablename__ = "favorites"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    label: Mapped[str] = mapped_column(String(60))
    lat: Mapped[float] = mapped_column(Float)
    lon: Mapped[float] = mapped_column(Float)
    user: Mapped[User] = relationship(back_populates="favorites")


class TripLog(Base):
    """Registro de cada ruta calculada: alimenta los indicadores de la variable dependiente."""

    __tablename__ = "trip_logs"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    mode: Mapped[str] = mapped_column(String(10))
    origin_lat: Mapped[float] = mapped_column(Float)
    origin_lon: Mapped[float] = mapped_column(Float)
    dest_lat: Mapped[float] = mapped_column(Float)
    dest_lon: Mapped[float] = mapped_column(Float)
    distance_m: Mapped[float] = mapped_column(Float)
    eta_s: Mapped[float] = mapped_column(Float)
    free_flow_s: Mapped[float] = mapped_column(Float)
    saturated_pct: Mapped[float] = mapped_column(Float)
    compute_ms: Mapped[float] = mapped_column(Float)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

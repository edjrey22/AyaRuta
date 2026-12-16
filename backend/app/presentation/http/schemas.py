"""Esquemas Pydantic: contrato público de la API (debe coincidir con specs/openapi.yaml)."""
from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class RegisterIn(BaseModel):
    email: EmailStr
    full_name: str = Field(min_length=2, max_length=120)
    password: str = Field(min_length=8, max_length=72)


class LoginIn(BaseModel):
    email: EmailStr
    password: str


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    email: EmailStr
    full_name: str
    role: str


class LatLon(BaseModel):
    lat: float
    lon: float


class RouteEdge(BaseModel):
    id: int
    name: str
    vc: float


class RouteComparison(BaseModel):
    static_eta_s: float
    dynamic_eta_s: float
    saving_pct: float
    static_saturated_pct: float
    dynamic_saturated_pct: float


class RouteOut(BaseModel):
    mode: str
    horizon_min: int
    origin_node: int
    destination_node: int
    path: list[LatLon]
    edges: list[RouteEdge]
    distance_m: float
    eta_s: float
    free_flow_s: float
    delay_s: float
    tti: float
    saturated_pct: float
    alerts_avoided: int
    compute_ms: float
    comparison: RouteComparison | None
    fatal_crashes_nearby: int = 0


class HeatCell(BaseModel):
    h3: str
    congestion: float
    z: float
    class_: str = Field(alias="class")
    boundary: list[list[float]]
    model_config = ConfigDict(populate_by_name=True)


class HeatmapOut(BaseModel):
    resolution: int
    generated_at: str
    cells: list[HeatCell]


class HotspotCluster(BaseModel):
    id: int
    lat: float
    lon: float
    cells: int
    mean_z: float
    h3: list[str]


class HotspotsOut(BaseModel):
    eps_m: float
    min_samples: int
    clusters: list[HotspotCluster]
    noise: int


class AlertIn(BaseModel):
    text: str = Field(min_length=10, max_length=1000)
    lat: float | None = None
    lon: float | None = None


class AlertOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    raw_text: str
    category: str
    severity: float
    status: str
    location_text: str
    edge_id: int | None
    lat: float | None
    lon: float | None
    starts_at: datetime
    ends_at: datetime | None
    confidence: float
    source: str


class AlertStatusIn(BaseModel):
    status: str = Field(pattern="^(activa|expirada|descartada)$")


class ObservationIn(BaseModel):
    edge_id: int
    volume_vph: float = Field(ge=0, le=10000)
    speed_kmh: float | None = Field(default=None, ge=0, le=150)
    observed_at: datetime | None = None
    source: str = Field(default="vision", pattern="^(vision|sumo|manual)$")


class ObservationBatchIn(BaseModel):
    items: list[ObservationIn] = Field(min_length=1, max_length=5000)


class ForecastPoint(BaseModel):
    horizon_min: int
    volume_vph: float
    capacity_eff_vph: float
    vc: float
    travel_time_s: float
    free_flow_s: float


class ForecastOut(BaseModel):
    edge_id: int
    name: str
    alert_severity: float
    forecasts: list[ForecastPoint]


class FavoriteIn(BaseModel):
    label: str = Field(min_length=1, max_length=60)
    lat: float = Field(ge=-90, le=90)
    lon: float = Field(ge=-180, le=180)


class FavoriteOut(FavoriteIn):
    model_config = ConfigDict(from_attributes=True)
    id: int


class StatsOut(BaseModel):
    trips: int
    mean_eta_s: float
    mean_tti: float
    mean_saturated_pct: float
    mean_compute_ms: float


class RiskCell(BaseModel):
    h3: str
    crashes: int
    deaths: int
    injured: int
    boundary: list[list[float]]


class CrashOut(BaseModel):
    code: str
    occurred_at: str
    kind: str
    deaths: int
    injured: int
    lat: float
    lon: float
    district: str
    cause: str


class RiskOut(BaseModel):
    source: str
    resolution: int
    total_crashes: int
    total_deaths: int
    by_hour: list[int]
    cells: list[RiskCell]
    crashes: list[CrashOut]

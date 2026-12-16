"""Pronóstico del tiempo de viaje por arista a 15, 30 y 60 min (módulo M4).

Modelo base interpretable: combinación del nivel reciente (suavizado exponencial) con el perfil
histórico de la misma franja horaria, ajustado por la capacidad efectiva ante alertas activas.
El modelo XGBoost entrenado en la tesis puede sustituirlo implementando `VolumeModel`.
"""
from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass
from datetime import datetime, timedelta
from typing import Protocol

from app.domain.traffic.bpr import bpr_time_s, free_flow_time_s

HORIZONS_MIN = (15, 30, 60)


class VolumeModel(Protocol):
    def predict(self, history: Sequence[tuple[datetime, float]], at: datetime) -> float: ...


def exp_smooth(values: Sequence[float], alpha: float = 0.5) -> float:
    if not values:
        return 0.0
    level = values[0]
    for v in values[1:]:
        level = alpha * v + (1 - alpha) * level
    return level


@dataclass
class SeasonalBlendModel:
    alpha: float = 0.5
    weight_recent_15: float = 0.8  # peso del nivel reciente según horizonte (decrece con h)

    def predict(self, history: Sequence[tuple[datetime, float]], at: datetime) -> float:
        if not history:
            return 0.0
        hist = sorted(history)
        recent = exp_smooth([v for _, v in hist[-6:]], self.alpha)
        same_slot = [v for t, v in hist if t.weekday() == at.weekday() and t.hour == at.hour]
        profile = sum(same_slot) / len(same_slot) if same_slot else recent
        h_min = max((at - hist[-1][0]).total_seconds() / 60, 0)
        w = max(0.2, self.weight_recent_15 - 0.01 * max(h_min - 15, 0))
        return w * recent + (1 - w) * profile


@dataclass
class EdgeForecast:
    horizon_min: int
    volume_vph: float
    capacity_eff_vph: float
    vc: float
    travel_time_s: float
    free_flow_s: float


def effective_capacity(capacity: float, severity: float) -> float:
    """Una alerta reduce la capacidad; con severidad 1 (cierre total) la arista queda en 0."""
    severity = max(0.0, min(1.0, severity))
    return 0.0 if severity >= 1.0 else capacity * (1 - 0.9 * severity)


def forecast_edge(
    history: Sequence[tuple[datetime, float]],
    now: datetime,
    length_m: float,
    free_speed_kmh: float,
    capacity_vph: float,
    severity: float = 0.0,
    model: VolumeModel | None = None,
    horizons: Sequence[int] = HORIZONS_MIN,
    alpha: float = 0.15,
    beta: float = 4.0,
) -> list[EdgeForecast]:
    m = model or SeasonalBlendModel()
    t0 = free_flow_time_s(length_m, free_speed_kmh)
    cap = effective_capacity(capacity_vph, severity)
    out = []
    for h in horizons:
        vol = m.predict(history, now + timedelta(minutes=h))
        tt = bpr_time_s(t0, vol, cap, alpha, beta)
        vc = vol / cap if cap > 0 else float("inf")
        out.append(EdgeForecast(h, round(vol, 1), round(cap, 1), vc, tt, t0))
    return out


def mae(y: Sequence[float], yhat: Sequence[float]) -> float:
    return sum(abs(a - b) for a, b in zip(y, yhat, strict=True)) / len(y)


def rmse(y: Sequence[float], yhat: Sequence[float]) -> float:
    return (sum((a - b) ** 2 for a, b in zip(y, yhat, strict=True)) / len(y)) ** 0.5


def mape(y: Sequence[float], yhat: Sequence[float]) -> float:
    pairs = [(a, b) for a, b in zip(y, yhat, strict=True) if a != 0]
    return 100 * sum(abs((a - b) / a) for a, b in pairs) / len(pairs)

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
class RidgeHorizonModel:
    """Modelo lineal por horizonte entrenado con LargeST (spec 007).

    ŷ(t+h)/escala = b·[1, y(t), y(t−15), y(t−30), y(t−45), P(t+h), P(t)], con y = volumen / escala,
    escala = media del historial de la arista y P = perfil semanal normalizado (168 franjas).
    Los coeficientes vienen de `scripts/entrenar_pronostico_largest.py`.
    """

    coefficients: dict[int, list[float]]
    weekly_profile: list[float]
    step_min: int = 15
    lags: int = 4
    utc_offset_h: int = -5  # hora local de Ayacucho (America/Lima, sin horario de verano)

    def _slot(self, at: datetime) -> int:
        local = at + timedelta(hours=self.utc_offset_h)
        return local.weekday() * 24 + local.hour

    @staticmethod
    def _value_at(hist: Sequence[tuple[datetime, float]], when: datetime) -> float:
        prev = [v for t, v in hist if t <= when]
        return prev[-1] if prev else hist[0][1]

    def predict(self, history: Sequence[tuple[datetime, float]], at: datetime) -> float:
        if not history:
            return 0.0
        hist = sorted(history)
        scale = sum(v for _, v in hist) / len(hist)
        if scale <= 0:
            return 0.0
        now = hist[-1][0]
        h_min = max((at - now).total_seconds() / 60, 0)
        horizon = min((h for h in sorted(self.coefficients) if h >= h_min), default=max(self.coefficients))
        lags = [self._value_at(hist, now - timedelta(minutes=self.step_min * j)) / scale for j in range(self.lags)]
        x = [1.0, *lags, self.weekly_profile[self._slot(at)], self.weekly_profile[self._slot(now)]]
        y = sum(b * xi for b, xi in zip(self.coefficients[horizon], x, strict=True))
        return max(0.0, y * scale)


@dataclass
class EdgeForecast:
    horizon_min: int
    volume_vph: float
    capacity_eff_vph: float
    vc: float
    travel_time_s: float
    free_flow_s: float


# Reducción de capacidad por lluvia (HCM 2010, cap. 10: lluvia ligera ≈ −8 %, moderada/intensa ≈ −14 %)
LIGHT_RAIN_MM, LIGHT_RAIN_FACTOR, HEAVY_RAIN_FACTOR = 2.5, 0.92, 0.86


def weather_capacity_factor(precip_mm_h: float) -> float:
    """Factor multiplicativo de capacidad según la precipitación horaria (mm/h)."""
    if precip_mm_h <= 0.1:
        return 1.0
    return LIGHT_RAIN_FACTOR if precip_mm_h < LIGHT_RAIN_MM else HEAVY_RAIN_FACTOR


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
    capacity_factor: float = 1.0,
) -> list[EdgeForecast]:
    """Pronóstico por horizonte. `capacity_factor` < 1 modela la lluvia u otras condiciones adversas."""
    m = model or SeasonalBlendModel()
    t0 = free_flow_time_s(length_m, free_speed_kmh)
    cap = effective_capacity(capacity_vph, severity) * capacity_factor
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

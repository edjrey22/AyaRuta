"""Adaptadores del pronóstico: carga del modelo entrenado con LargeST y proveedores de clima (spec 007)."""
from __future__ import annotations

import json
import logging
import time
from datetime import datetime, timedelta
from functools import lru_cache
from pathlib import Path

import httpx

from app.domain.traffic.forecast import RidgeHorizonModel, SeasonalBlendModel, VolumeModel, weather_capacity_factor

log = logging.getLogger("ayaruta.pronostico")
MODELS = Path(__file__).parent / "models"
LOCAL_OFFSET = timedelta(hours=-5)  # America/Lima


@lru_cache
def load_volume_model(kind: str = "ridge") -> VolumeModel:
    """`ridge` = modelo entrenado con LargeST; `blend` = mezcla estacional base de la versión 1."""
    if kind == "ridge":
        d = json.loads((MODELS / "pronostico_largest.json").read_text(encoding="utf-8"))
        return RidgeHorizonModel({int(k): v for k, v in d["coeficientes"].items()}, d["perfil_hora_semana"],
                                 step_min=d["paso_min"], lags=d["lags"])
    return SeasonalBlendModel()


class NoWeather:
    def capacity_factor(self, at: datetime) -> float:
        return 1.0


class ClimatologyWeather:
    """Factor esperado según la climatología horaria de Ayacucho (Open-Meteo 2024–2026)."""

    def __init__(self, table: dict[str, dict]):
        self.table = table

    @classmethod
    def from_file(cls, path: Path = MODELS / "climatologia_lluvia.json") -> ClimatologyWeather:
        return cls(json.loads(path.read_text(encoding="utf-8"))["tabla"])

    def capacity_factor(self, at: datetime) -> float:
        local = at + LOCAL_OFFSET
        row = self.table.get(f"{local.month:02d}-{local.hour:02d}")
        return row["factor_capacidad"] if row else 1.0


class OpenMeteoWeather:
    """Pronóstico de lluvia en vivo de Open-Meteo; ante cualquier fallo usa la climatología."""

    URL = ("https://api.open-meteo.com/v1/forecast?latitude=-13.16&longitude=-74.22"
           "&hourly=precipitation&forecast_days=2&timezone=UTC")

    def __init__(self, fallback: ClimatologyWeather, ttl_s: int = 1800, timeout_s: float = 3.0,
                 client: httpx.Client | None = None):
        self.fallback, self.ttl_s, self.timeout_s = fallback, ttl_s, timeout_s
        self.client = client or httpx.Client(timeout=timeout_s)
        self._hours: dict[str, float] = {}
        self._fetched = 0.0

    def _refresh(self) -> None:
        if self._hours and time.time() - self._fetched < self.ttl_s:
            return
        r = self.client.get(self.URL)
        r.raise_for_status()
        h = r.json()["hourly"]
        self._hours = dict(zip(h["time"], h["precipitation"], strict=True))
        self._fetched = time.time()

    def capacity_factor(self, at: datetime) -> float:
        try:
            self._refresh()
            p = self._hours.get(at.strftime("%Y-%m-%dT%H:00"))
            if p is not None:
                return weather_capacity_factor(float(p))
        except Exception as exc:  # noqa: BLE001 - degradación elegante
            log.warning("Open-Meteo no disponible: %s", exc)
        return self.fallback.capacity_factor(at)


def build_weather(source: str):
    if source == "none":
        return NoWeather()
    clim = ClimatologyWeather.from_file()
    return OpenMeteoWeather(clim) if source == "openmeteo" else clim

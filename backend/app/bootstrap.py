"""Raíz de composición: crea los adaptadores concretos una sola vez a partir de la configuración.

Es el único lugar que conoce a la vez la infraestructura y la aplicación; las demás capas reciben
sus dependencias ya construidas (inyección de dependencias).
"""
from __future__ import annotations

from dataclasses import dataclass
from typing import Any

from app.domain.traffic.parameters import TrafficParameters
from app.infrastructure.cache import Cache
from app.infrastructure.config import Settings
from app.infrastructure.crashes import JsonCrashRepository
from app.infrastructure.forecasting import build_weather, load_volume_model
from app.infrastructure.security import BcryptPasswordHasher, JwtTokenService, SystemClock
from app.infrastructure.semantic.classifier_loader import load_classifier


@dataclass
class Container:
    settings: Settings
    cache: Cache
    hasher: BcryptPasswordHasher
    tokens: JwtTokenService
    clock: SystemClock
    params: TrafficParameters
    volume_model: Any
    weather: Any
    classifier: Any
    crashes: JsonCrashRepository

    @classmethod
    def build(cls, s: Settings) -> Container:
        return cls(
            settings=s,
            cache=Cache.from_url(s.redis_url),
            hasher=BcryptPasswordHasher(),
            tokens=JwtTokenService(s.jwt_secret, s.jwt_algorithm, s.jwt_expire_minutes),
            clock=SystemClock(),
            params=TrafficParameters(bpr_alpha=s.bpr_alpha, bpr_beta=s.bpr_beta,
                                     alert_penalty_lambda=s.alert_penalty_lambda,
                                     saturation_threshold=s.saturation_threshold),
            volume_model=load_volume_model(s.forecast_model),
            weather=build_weather(s.weather_source),
            classifier=load_classifier() if s.semantic_classifier else None,
            crashes=JsonCrashRepository(),
        )

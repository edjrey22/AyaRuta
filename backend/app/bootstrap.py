"""Raíz de composición: crea los adaptadores concretos una sola vez a partir de la configuración.

Es el único lugar que conoce a la vez la infraestructura y la aplicación; las demás capas reciben
sus dependencias ya construidas (inyección de dependencias).
"""
from __future__ import annotations

from dataclasses import dataclass

from app.domain.traffic.parameters import TrafficParameters
from app.infrastructure.cache import Cache
from app.infrastructure.config import Settings
from app.infrastructure.security import BcryptPasswordHasher, JwtTokenService, SystemClock


@dataclass
class Container:
    settings: Settings
    cache: Cache
    hasher: BcryptPasswordHasher
    tokens: JwtTokenService
    clock: SystemClock
    params: TrafficParameters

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
        )

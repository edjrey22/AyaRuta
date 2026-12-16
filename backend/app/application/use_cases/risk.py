"""Caso de uso: capa de riesgo vial con siniestros fatales del ONSV (spec 009)."""
from __future__ import annotations

from collections import Counter

from app.application.ports import CrashRepository
from app.domain.traffic.risk import risk_cells


class GetRoadRisk:
    def __init__(self, crashes: CrashRepository):
        self.crashes = crashes

    def execute(self, res: int = 8) -> dict:
        cs = self.crashes.all()
        by_hour = Counter(int(c.occurred_at[11:13]) for c in cs if len(c.occurred_at) >= 13)
        return {
            "source": "ONSV (MTC), siniestros fatales 2021–2025 en el Área Metropolitana de Ayacucho",
            "resolution": res, "total_crashes": len(cs), "total_deaths": sum(c.deaths for c in cs),
            "by_hour": [by_hour.get(h, 0) for h in range(24)],
            "cells": risk_cells(cs, res),
            "crashes": [{"code": c.code, "occurred_at": c.occurred_at, "kind": c.kind, "deaths": c.deaths,
                         "injured": c.injured, "lat": c.lat, "lon": c.lon, "district": c.district,
                         "cause": c.cause} for c in cs],
        }

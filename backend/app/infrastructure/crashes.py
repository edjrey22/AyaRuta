"""Repositorio de siniestros del ONSV (archivo JSON versionado, datos abiertos del MTC)."""
from __future__ import annotations

import json
from functools import lru_cache
from pathlib import Path

from app.domain.traffic.risk import Crash

DATA = Path(__file__).parent / "models" / "siniestros_onsv.json"


class JsonCrashRepository:
    def __init__(self, path: Path = DATA):
        self.path = path

    @lru_cache(maxsize=1)  # noqa: B019 - una instancia por proceso (raíz de composición)
    def all(self) -> list[Crash]:
        d = json.loads(self.path.read_text(encoding="utf-8"))
        return [Crash(c["codigo"], c["fecha_hora"], c["clase"], c["fallecidos"], c["lesionados"], c["lat"], c["lon"],
                      c["distrito"], c.get("causa", "")) for c in d["siniestros"]]

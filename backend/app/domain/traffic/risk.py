"""Riesgo vial a partir de siniestros históricos (spec 009)."""
from __future__ import annotations

from collections import defaultdict
from dataclasses import dataclass

from app.domain.traffic import spatial
from app.domain.traffic.routing import haversine_m


@dataclass(frozen=True)
class Crash:
    code: str
    occurred_at: str
    kind: str
    deaths: int
    injured: int
    lat: float
    lon: float
    district: str
    cause: str = ""


def risk_cells(crashes: list[Crash], res: int = 8) -> list[dict]:
    """Agrega los siniestros por celda H3: número de siniestros, fallecidos y lesionados."""
    acc: dict[str, list[Crash]] = defaultdict(list)
    for c in crashes:
        acc[spatial.cell_of(c.lat, c.lon, res)].append(c)
    cells = [{"h3": cell, "crashes": len(cs), "deaths": sum(c.deaths for c in cs),
              "injured": sum(c.injured for c in cs),
              "boundary": [[lat, lon] for lat, lon in spatial.cell_boundary(cell)]} for cell, cs in acc.items()]
    return sorted(cells, key=lambda x: (-x["crashes"], -x["deaths"]))


def crashes_near_path(path: list[tuple[float, float]], crashes: list[Crash], radius_m: float = 100.0) -> list[Crash]:
    """Siniestros a menos de `radius_m` de algún vértice del recorrido (aproximación conservadora)."""
    if not path:
        return []
    lats, lons = [p[0] for p in path], [p[1] for p in path]
    pad = radius_m / 111_000 * 1.5
    box = (min(lats) - pad, max(lats) + pad, min(lons) - pad, max(lons) + pad)
    near = []
    for c in crashes:
        if not (box[0] <= c.lat <= box[1] and box[2] <= c.lon <= box[3]):
            continue
        if any(haversine_m(c.lat, c.lon, la, lo) <= radius_m for la, lo in path):
            near.append(c)
    return near

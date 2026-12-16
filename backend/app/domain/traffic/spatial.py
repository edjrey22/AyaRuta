"""Análisis espacial (módulo M3): malla H3, Getis-Ord Gi* y DBSCAN. Ecuación (4) de la tesis."""
from __future__ import annotations

import math
from dataclasses import dataclass

import h3
import numpy as np

from app.domain.traffic.routing import haversine_m


def cell_of(lat: float, lon: float, res: int = 9) -> str:
    return h3.latlng_to_cell(lat, lon, res)


def cell_boundary(cell: str) -> list[tuple[float, float]]:
    return [(lat, lon) for lat, lon in h3.cell_to_boundary(cell)]


def getis_ord_gi_star(values: dict[str, float], k: int = 1) -> dict[str, float]:
    """Gi* con pesos binarios: w_ij = 1 si j está a <= k anillos de i (incluida i).

    Solo se consideran vecinos presentes en `values` (celdas con datos).
    Devuelve la puntuación z por celda.
    """
    cells = list(values)
    n = len(cells)
    if n < 3:
        return {c: 0.0 for c in cells}
    x = np.array([values[c] for c in cells], dtype=float)
    xbar = x.mean()
    s = math.sqrt((x**2).mean() - xbar**2)
    if s == 0:
        return {c: 0.0 for c in cells}
    idx = {c: i for i, c in enumerate(cells)}
    z: dict[str, float] = {}
    for c in cells:
        neigh = [idx[nb] for nb in h3.grid_disk(c, k) if nb in idx]
        wsum = float(len(neigh))  # pesos binarios => sum w = sum w^2
        num = x[neigh].sum() - xbar * wsum
        den = s * math.sqrt((n * wsum - wsum**2) / (n - 1))
        z[c] = float(num / den) if den > 0 else 0.0
    return z


def classify_z(z: float) -> str:
    """Nivel de confianza del punto caliente/frío (umbral bilateral)."""
    a = abs(z)
    level = "99" if a >= 2.576 else "95" if a >= 1.96 else "90" if a >= 1.645 else None
    if level is None:
        return "neutral"
    return ("caliente_" if z > 0 else "frio_") + level


@dataclass
class Cluster:
    label: int
    members: list[int]
    lat: float
    lon: float


def dbscan(points: list[tuple[float, float]], eps_m: float, min_samples: int) -> list[int]:
    """DBSCAN con distancia haversine. Devuelve etiqueta por punto (-1 = ruido)."""
    n = len(points)
    labels = [-2] * n  # -2 sin visitar

    def region(i: int) -> list[int]:
        la, lo = points[i]
        return [j for j in range(n) if haversine_m(la, lo, *points[j]) <= eps_m]

    cid = -1
    for i in range(n):
        if labels[i] != -2:
            continue
        neigh = region(i)
        if len(neigh) < min_samples:
            labels[i] = -1
            continue
        cid += 1
        labels[i] = cid
        seeds = [j for j in neigh if j != i]
        while seeds:
            j = seeds.pop()
            if labels[j] == -1:
                labels[j] = cid  # punto frontera
            if labels[j] != -2:
                continue
            labels[j] = cid
            nj = region(j)
            if len(nj) >= min_samples:
                seeds.extend(nj)
    return labels


def clusters_from_labels(points: list[tuple[float, float]], labels: list[int]) -> list[Cluster]:
    out: dict[int, list[int]] = {}
    for i, lab in enumerate(labels):
        if lab >= 0:
            out.setdefault(lab, []).append(i)
    res = []
    for lab, mem in sorted(out.items()):
        lat = sum(points[i][0] for i in mem) / len(mem)
        lon = sum(points[i][1] for i in mem) / len(mem)
        res.append(Cluster(lab, mem, lat, lon))
    return res

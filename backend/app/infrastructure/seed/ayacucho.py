"""Datos semilla: subred del centro histórico de Ayacucho y observaciones sintéticas.

En producción el grafo se importa desde OpenStreetMap con `scripts/importar_osm.py` (OSMnx)
y las observaciones llegan del módulo de visión (YOLO11 + ByteTrack) o de SUMO.
Aquí se genera una malla de 7 x 7 intersecciones (≈110 m por cuadra) centrada en la Plaza de
Armas para demostración y pruebas reproducibles.
"""
from __future__ import annotations

import math
import os
import random
from datetime import UTC, datetime, timedelta

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.domain.traffic.routing import haversine_m
from app.domain.traffic.spatial import cell_of
from app.infrastructure.persistence.models import Edge, Node, TrafficObservation, User
from app.infrastructure.security import BcryptPasswordHasher

PLAZA = (-13.16314, -74.22436)
STEP_LAT, STEP_LON = 0.0010, 0.00102  # ≈ 110 m
# Calles este-oeste (filas) y norte-sur (columnas); los bordes son avenidas.
ROWS = ["Av. Mariscal Cáceres", "Jr. Libertad", "Jr. Lima", "Jr. Asamblea",
        "Jr. 9 de Diciembre", "Jr. Grau", "Av. Ramón Castilla"]
COLS = ["Av. Independencia", "Jr. Bellido", "Jr. Callao", "Jr. 28 de Julio",
        "Jr. Garcilaso de la Vega", "Av. Arenales", "Av. Cusco"]
N = 7


def _profile(hour: int) -> float:
    """Perfil horario típico: picos 7–9 h, 12–14 h y 17–19 h."""
    peaks = [(8, 0.55), (13, 0.35), (18, 0.6)]
    base = 0.25 + sum(a * math.exp(-((hour - h) ** 2) / 2.0) for h, a in peaks)
    return base if 6 <= hour <= 22 else 0.1


def seed(db: Session, hours_back: int = 48, step_min: int = 60, rnd_seed: int = 7) -> dict:
    if db.scalar(select(func.count()).select_from(Node)):
        return {"seeded": False}
    rnd = random.Random(rnd_seed)
    ids = {}
    nid = 1
    for r in range(N):
        for c in range(N):
            lat = round(PLAZA[0] + (3 - r) * STEP_LAT, 6)
            lon = round(PLAZA[1] + (c - 3) * STEP_LON, 6)
            central = abs(r - 3) <= 1 and abs(c - 3) <= 1
            sig = central or (r in (0, N - 1) and c in (0, 3, N - 1))
            name = "Plaza de Armas" if (r, c) == (3, 3) else f"{ROWS[r]} / {COLS[c]}"
            db.add(Node(id=nid, name=name, lat=lat, lon=lon, has_signal=sig,
                        signal_cycle_s=90.0 if sig else None, signal_green_s=40.0 if sig else None))
            ids[(r, c)] = nid
            nid += 1
    db.flush()
    nodes = {n.id: n for n in db.scalars(select(Node))}
    eid = 1

    def add(a, b, name, avenue):
        nonlocal eid
        na, nb = nodes[a], nodes[b]
        length = haversine_m(na.lat, na.lon, nb.lat, nb.lon)
        db.add(Edge(id=eid, source_id=a, target_id=b, name=name, length_m=round(length, 1),
                    free_speed_kmh=45.0 if avenue else 25.0,
                    capacity_vph=1800.0 if avenue else 700.0, lanes=2 if avenue else 1,
                    h3_cell=cell_of((na.lat + nb.lat) / 2, (na.lon + nb.lon) / 2, 9)))
        eid += 1

    for r in range(N):
        for c in range(N - 1):
            av = r in (0, N - 1)
            add(ids[(r, c)], ids[(r, c + 1)], ROWS[r], av)
            add(ids[(r, c + 1)], ids[(r, c)], ROWS[r], av)
    for c in range(N):
        for r in range(N - 1):
            av = c in (0, N - 1)
            add(ids[(r, c)], ids[(r + 1, c)], COLS[c], av)
            add(ids[(r + 1, c)], ids[(r, c)], COLS[c], av)
    db.flush()

    now = datetime.now(UTC).replace(second=0, microsecond=0)
    edges = list(db.scalars(select(Edge)))
    center = {n.id: math.hypot(n.lat - PLAZA[0], n.lon - PLAZA[1]) for n in nodes.values()}
    maxd = max(center.values())
    obs = []
    for k in range(hours_back * 60 // step_min, -1, -1):
        ts = now - timedelta(minutes=k * step_min)
        prof = _profile((ts - timedelta(hours=5)).hour)  # hora local de Ayacucho (UTC-5)
        for e in edges:
            # el centro histórico concentra la congestión (grados de saturación cercanos a 1)
            closeness = 1 - center[e.source_id] / maxd
            ratio = prof * (0.6 + 0.9 * closeness) * rnd.uniform(0.85, 1.15)
            obs.append(TrafficObservation(edge_id=e.id, observed_at=ts,
                                          volume_vph=round(e.capacity_vph * ratio, 1),
                                          speed_kmh=None, source="sumo"))
    db.add_all(obs)
    # operador de demostración para validar avisos e ingerir conteos (cambiar la clave en producción)
    db.add(User(email="operador@ayaruta.pe", full_name="Operador Centro de Control", role="operador",
                password_hash=BcryptPasswordHasher().hash(os.getenv("AYARUTA_OPERATOR_PASSWORD", "Operador#2027"))))
    db.commit()
    return {"seeded": True, "nodes": len(nodes), "edges": len(edges), "observations": len(obs)}

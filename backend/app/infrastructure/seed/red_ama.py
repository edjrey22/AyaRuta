"""Carga la red vial real del AMA (spec 006) y observaciones sintéticas iniciales.

La red sale de `data/red_ama.json.gz`, generado por `scripts/construir_red_ama.py` desde los datos
limpios de OpenStreetMap. Las observaciones sintéticas (fuente "sumo") se reemplazan por los conteos
reales del módulo de visión en cuanto estos se ingieren por `POST /observations`.
"""
from __future__ import annotations

import gzip
import json
import math
import os
import random
from datetime import UTC, datetime, timedelta
from pathlib import Path

from sqlalchemy import func, insert, select
from sqlalchemy.orm import Session

from app.domain.traffic.spatial import cell_of
from app.infrastructure.persistence.models import Edge, Node, TrafficObservation, User
from app.infrastructure.security import BcryptPasswordHasher
from app.infrastructure.seed.ayacucho import PLAZA, _profile
from app.infrastructure.seed.red_builder import SIGNAL_CYCLE_S, SIGNAL_GREEN_S

DATA = Path(__file__).parent / "data" / "red_ama.json.gz"


def load_network_file(path: Path = DATA) -> dict:
    with gzip.open(path, "rt", encoding="utf-8") as f:
        return json.load(f)


def seed_ama(db: Session, hours_back: int = 6, step_min: int = 60, rnd_seed: int = 7,
             path: Path = DATA) -> dict:
    if db.scalar(select(func.count()).select_from(Node)):
        return {"seeded": False}
    red = load_network_file(path)
    coords = {}
    rows = []
    for nid, lat, lon, sig in red["nodes"]:
        coords[nid] = (lat, lon)
        rows.append({"id": nid, "name": "", "lat": lat, "lon": lon, "has_signal": bool(sig),
                     "signal_cycle_s": SIGNAL_CYCLE_S if sig else None,
                     "signal_green_s": SIGNAL_GREEN_S if sig else None})
    db.execute(insert(Node), rows)
    erows = []
    for eid, s, t, name, length, speed, cap, lanes, district in red["edges"]:
        (la, lo), (lb, lob) = coords[s], coords[t]
        erows.append({"id": eid, "source_id": s, "target_id": t, "name": name[:120], "length_m": length,
                      "free_speed_kmh": speed, "capacity_vph": cap, "lanes": lanes,
                      "district": district, "h3_cell": cell_of((la + lb) / 2, (lo + lob) / 2, 9)})
    db.execute(insert(Edge), erows)

    # Observaciones sintéticas: perfil horario × jerarquía vial × cercanía al centro histórico
    rnd = random.Random(rnd_seed)
    now = datetime.now(UTC).replace(minute=0, second=0, microsecond=0)
    dist = {e["id"]: math.hypot((coords[e["source_id"]][0] - PLAZA[0]) * 111.0,
                                (coords[e["source_id"]][1] - PLAZA[1]) * 108.0) for e in erows}
    obs = []
    for k in range(hours_back * 60 // step_min, -1, -1):
        ts = now - timedelta(minutes=k * step_min)
        prof = _profile((ts - timedelta(hours=5)).hour)
        for e in erows:
            closeness = math.exp(-dist[e["id"]] / 1.5)  # decae con ~1,5 km desde la Plaza de Armas
            hierarchy = 1.0 if e["capacity_vph"] >= 1000 else 0.6
            ratio = prof * hierarchy * (0.45 + 1.0 * closeness) * rnd.uniform(0.85, 1.15)
            obs.append({"edge_id": e["id"], "observed_at": ts, "source": "sumo", "speed_kmh": None,
                        "volume_vph": round(e["capacity_vph"] * ratio, 1)})
    for i in range(0, len(obs), 20_000):
        db.execute(insert(TrafficObservation), obs[i:i + 20_000])
    if not db.scalar(select(User).where(User.email == "operador@ayaruta.pe")):
        db.add(User(email="operador@ayaruta.pe", full_name="Operador Centro de Control", role="operador",
                    password_hash=BcryptPasswordHasher().hash(os.getenv("AYARUTA_OPERATOR_PASSWORD", "Operador#2027"))))
    db.commit()
    return {"seeded": True, "network": "ama", "nodes": len(rows), "edges": len(erows),
            "observations": len(obs)}

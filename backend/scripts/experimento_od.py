"""Experimento de 36 pares origen-destino: ruteo estático vs dinámico (diseño de medidas pareadas).

Uso: python scripts/experimento_od.py --base http://localhost:8000 --out ../docs/resultados [--red ama]
Con --red malla usa la malla de demostración de 49 intersecciones; con --red ama sortea pares de
intersecciones reales (grado >= 3) de la red vial del AMA separadas entre 1,5 y 5 km en línea recta.
Genera od_resultados.csv y un resumen con la prueba t pareada y Wilcoxon (apartado 2.8.3 de la tesis).
"""
import argparse
import csv
import gzip
import itertools
import json
import math
import random
from collections import Counter
from pathlib import Path

import httpx
from scipy import stats

PLAZA = (-13.16314, -74.22436)
STEP_LAT, STEP_LON = 0.0010, 0.00102


def node(r, c):
    return round(PLAZA[0] + (3 - r) * STEP_LAT, 6), round(PLAZA[1] + (c - 3) * STEP_LON, 6)


RED_AMA = Path(__file__).resolve().parents[1] / "app/infrastructure/seed/data/red_ama.json.gz"


def _km(a, b):
    dy = (a[0] - b[0]) * 111.32
    dx = (a[1] - b[1]) * 111.32 * math.cos(math.radians(a[0]))
    return math.hypot(dx, dy)


def candidatos_malla():
    border = [(r, c) for r in range(7) for c in range(7) if r in (0, 6) or c in (0, 6)]
    cands = [(o, d) for o, d in itertools.permutations(border, 2)
             if abs(o[0] - d[0]) + abs(o[1] - d[1]) >= 6]   # pares que cruzan el centro
    random.Random(2027).shuffle(cands)
    return [(node(*o), node(*d), f"{o}", f"{d}") for o, d in cands]


def candidatos_ama(n_max=2000):
    red = json.load(gzip.open(RED_AMA))
    grado = Counter()
    for e in red["edges"]:
        grado[e[1]] += 1
        grado[e[2]] += 1
    nodos = [(n[0], (n[1], n[2])) for n in red["nodes"] if grado[n[0]] >= 3]
    rng = random.Random(2027)
    out = []
    while len(out) < n_max:
        (io, o), (id_, d) = rng.sample(nodos, 2)
        if 1.5 <= _km(o, d) <= 5.0:
            out.append((o, d, f"n{io}", f"n{id_}"))
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", default="http://localhost:8000")
    ap.add_argument("--out", default="resultados")
    ap.add_argument("--pairs", type=int, default=36)
    ap.add_argument("--red", choices=["malla", "ama"], default="malla")
    a = ap.parse_args()
    cands = candidatos_ama() if a.red == "ama" else candidatos_malla()
    rows = []
    with httpx.Client(base_url=a.base, timeout=20) as c:
        for (olat, olon), (dlat, dlon), o, d in cands:
            if len(rows) == a.pairs:
                break
            resp = c.get("/api/v1/routes", params=dict(origin_lat=olat, origin_lon=olon, dest_lat=dlat,
                                                        dest_lon=dlon, mode="dynamic"))
            if resp.status_code != 200:   # par sin ruta (componente aislado): se sortea otro
                continue
            r = resp.json()
            cmp = r["comparison"]
            if not cmp:
                continue
            rows.append({"par": len(rows) + 1, "origen": o, "destino": d,
                         "distancia_m": r.get("distance_m"),
                         "tt_estatico_s": cmp["static_eta_s"], "tt_dinamico_s": cmp["dynamic_eta_s"],
                         "ahorro_pct": cmp["saving_pct"], "sat_estatico_pct": cmp["static_saturated_pct"],
                         "sat_dinamico_pct": cmp["dynamic_saturated_pct"], "compute_ms": r["compute_ms"]})
    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    with open(out / "od_resultados.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0]))
        w.writeheader()
        w.writerows(rows)
    s = [x["tt_estatico_s"] for x in rows]
    d = [x["tt_dinamico_s"] for x in rows]
    t = stats.ttest_rel(s, d, alternative="greater")
    wil = stats.wilcoxon(s, d, alternative="greater", zero_method="zsplit")
    sh = stats.shapiro([a_ - b_ for a_, b_ in zip(s, d, strict=False)])
    summary = {
        "n": len(rows), "media_estatico_s": round(sum(s) / len(s), 1), "media_dinamico_s": round(sum(d) / len(d), 1),
        "reduccion_media_pct": round(100 * (sum(s) - sum(d)) / sum(s), 1),
        "sat_media_estatico_pct": round(sum(x["sat_estatico_pct"] for x in rows) / len(rows), 1),
        "sat_media_dinamico_pct": round(sum(x["sat_dinamico_pct"] for x in rows) / len(rows), 1),
        "shapiro_p": round(float(sh.pvalue), 4), "t": round(float(t.statistic), 3), "t_p": float(t.pvalue),
        "wilcoxon_W": float(wil.statistic), "wilcoxon_p": float(wil.pvalue),
        "distancia_media_m": round(sum(x["distancia_m"] or 0 for x in rows) / len(rows), 1),
        "compute_ms_medio": round(sum(x["compute_ms"] for x in rows) / len(rows), 2),
    }
    (out / "od_resumen.json").write_text(json.dumps(summary, indent=2, ensure_ascii=False), encoding="utf-8")
    print(json.dumps(summary, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()

"""Climatología de lluvia de Ayacucho para el factor de capacidad (spec 007).

Lee datos/limpios/open_meteo/clima_horario_ayacucho.csv (Open-Meteo, 2024-01 a 2026-12, CC BY 4.0) y guarda,
por mes y hora local, la probabilidad de lluvia, la precipitación media y el factor de capacidad esperado.
Uso: python scripts/construir_climatologia.py --csv ../../datos/limpios/open_meteo/clima_horario_ayacucho.csv
"""
import argparse
import csv
import json
import sys
from collections import defaultdict
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app.domain.traffic.forecast import weather_capacity_factor  # noqa: E402

SALIDA = Path(__file__).resolve().parents[1] / "app" / "infrastructure" / "models" / "climatologia_lluvia.json"


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--csv", required=True)
    a = ap.parse_args()
    acc: dict[tuple[int, int], list[float]] = defaultdict(list)
    with open(a.csv, encoding="utf-8") as f:
        for r in csv.DictReader(f):
            mes, hora = int(r["fecha_hora"][5:7]), int(r["fecha_hora"][11:13])  # ya en hora local (-05:00)
            acc[(mes, hora)].append(float(r["precipitacion_mm"]))
    tabla = {}
    for (mes, hora), v in sorted(acc.items()):
        tabla[f"{mes:02d}-{hora:02d}"] = {
            "prob_lluvia": round(sum(p > 0.1 for p in v) / len(v), 3),
            "precip_media_mm": round(sum(v) / len(v), 3),
            "factor_capacidad": round(sum(weather_capacity_factor(p) for p in v) / len(v), 4),
        }
    n = sum(len(v) for v in acc.values())
    out = {"fuente": "Open-Meteo, histórico horario en -13,11; -74,26 (CC BY 4.0)", "horas": n, "tabla": tabla}
    SALIDA.write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
    peor = min(tabla.items(), key=lambda kv: kv[1]["factor_capacidad"])
    print(f"{n} horas; peor franja {peor[0]}: {peor[1]} -> {SALIDA}")


if __name__ == "__main__":
    main()

"""Extrae los siniestros fatales georreferenciados del AMA (ONSV, 2021–2025) para la capa de riesgo (spec 009).

Uso: python scripts/construir_riesgo_onsv.py --csv ../../datos/limpios/onsv/siniestros_fatales_ama_2021-2025.csv
"""
import argparse
import csv
import json
from pathlib import Path

SALIDA = Path(__file__).resolve().parents[1] / "app" / "infrastructure" / "models" / "siniestros_onsv.json"


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--csv", required=True)
    a = ap.parse_args()
    out = []
    with open(a.csv, encoding="utf-8") as f:
        for r in csv.DictReader(f):
            if r["coordenada_valida"] != "True" or not r["latitud"]:
                continue
            out.append({"codigo": r["codigo_siniestro"], "fecha_hora": r["fecha_hora"],
                        "clase": r["clase_siniestro"].title(), "fallecidos": int(r["cantidad_de_fallecidos"] or 0),
                        "lesionados": int(r["cantidad_de_lesionados"] or 0), "lat": float(r["latitud"]),
                        "lon": float(r["longitud"]), "distrito": r["distrito"].title(), "zona": r["zona"].title(),
                        "causa": r["causa_especifica"].capitalize()})
    SALIDA.write_text(json.dumps({"fuente": "Observatorio Nacional de Seguridad Vial (MTC), datos abiertos",
                                  "siniestros": out}, ensure_ascii=False, indent=1), encoding="utf-8")
    print(len(out), "siniestros ->", SALIDA)


if __name__ == "__main__":
    main()

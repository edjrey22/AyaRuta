"""Genera app/infrastructure/seed/data/red_ama.json.gz desde los datos limpios de OpenStreetMap (spec 006).

Uso:  python scripts/construir_red_ama.py --datos ../../datos/limpios/osm
"""
import argparse
import gzip
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.infrastructure.seed.red_builder import build_network  # noqa: E402

SALIDA = Path(__file__).resolve().parents[1] / "app" / "infrastructure" / "seed" / "data" / "red_ama.json.gz"


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--datos", required=True, help="carpeta datos/limpios/osm")
    ap.add_argument("--salida", default=str(SALIDA))
    a = ap.parse_args()
    d = Path(a.datos)
    vias = json.loads((d / "ama_vias.geojson").read_text(encoding="utf-8"))["features"]
    inter = json.loads((d / "ama_intersecciones.geojson").read_text(encoding="utf-8"))["features"]
    infra = json.loads((d / "ama_infraestructura.geojson").read_text(encoding="utf-8"))["features"]
    signals = [(f["geometry"]["coordinates"][1], f["geometry"]["coordinates"][0]) for f in infra
               if f["properties"].get("clase") == "traffic_signals" and f["geometry"]["type"] == "Point"]
    red = build_network(vias, inter, signals)
    red["fuente"] = ("© Colaboradores de OpenStreetMap (ODbL 1.0), vía Overture Maps; "
                     "procesado para el Área Metropolitana de Ayacucho")
    red["columnas_nodos"] = ["id", "lat", "lon", "semaforo"]
    red["columnas_aristas"] = ["id", "origen", "destino", "nombre", "longitud_m", "vel_libre_kmh",
                               "capacidad_vph", "carriles", "distrito"]
    with gzip.open(a.salida, "wt", encoding="utf-8") as f:
        json.dump(red, f, ensure_ascii=False, separators=(",", ":"))
    print(f"{len(red['nodes'])} nodos, {len(red['edges'])} aristas, "
          f"{sum(n[3] for n in red['nodes'])} semáforos -> {a.salida}")


if __name__ == "__main__":
    main()

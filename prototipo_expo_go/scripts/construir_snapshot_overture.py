"""Convierte el extracto de OpenStreetMap (vía Overture Maps, licencia ODbL) en src/data/ayacucho_osm.json.

Uso: python scripts/construir_snapshot_overture.py <carpeta_geojson> src/data/ayacucho_osm.json
La carpeta se obtiene con scripts/descargar_osm_overture.py. Todas las entidades conservadas tienen como fuente
OpenStreetMap (campo sources.dataset), por lo que el resultado equivale a consultar OSM directamente.
"""
import json, sys
from shapely.geometry import shape

src, dst = sys.argv[1], sys.argv[2]
BBOX = [-74.2450, -13.1850, -74.2000, -13.1400]
CLS = {"trunk": "primary", "primary": "primary", "secondary": "secondary", "tertiary": "tertiary",
       "residential": "residential", "unclassified": "unclassified", "living_street": "living_street",
       "service": "service", "pedestrian": "pedestrian"}

def osm_only(p):
    return any(s.get("dataset") == "OpenStreetMap" for s in (p.get("sources") or []))

def r5(c):
    return [round(c[0], 6), round(c[1], 6)]

def oneway(p):
    for a in p.get("access_restrictions") or []:
        w = a.get("when") or {}
        if a.get("access_type") == "denied" and w.get("heading") == "backward" and not w.get("mode"):
            return True
    return False

def speed(p):
    for s in p.get("speed_limits") or []:
        m = (s.get("max_speed") or {})
        if m.get("value") and not s.get("between"):
            v = m["value"]
            return round(v * 1.609) if m.get("unit") == "mph" else v
    return None

roads = []
for f in json.load(open(f"{src}/transportation_segment.geojson"))["features"]:
    p = f["properties"]
    if p["subtype"] != "road" or p["class"] not in CLS or not osm_only(p):
        continue
    name = (p.get("names") or {}).get("primary")
    coords = [r5(c) for c in f["geometry"]["coordinates"]]
    roads.append({"id": [s["record_id"] for s in p["sources"] if s.get("dataset") == "OpenStreetMap"][0].split("@")[0],
                  "name": name, "cls": CLS[p["class"]], "maxspeed": speed(p), "oneway": oneway(p), "coords": coords})

signals, pois = [], []
for f in json.load(open(f"{src}/base_infrastructure.geojson"))["features"]:
    p = f["properties"]
    if not osm_only(p):
        continue
    if p["class"] == "traffic_signals":
        signals.append(r5(f["geometry"]["coordinates"]))
    elif p["class"] == "bus_station" and (p.get("names") or {}).get("primary"):
        c = shape(f["geometry"]).representative_point()
        pois.append({"name": p["names"]["primary"], "kind": "terminal", "at": r5((c.x, c.y))})

KIND = {"school": "colegio", "college": "universidad", "university": "universidad", "hospital": "salud",
        "clinic": "salud", "plaza": "plaza", "kindergarten": "colegio", "stadium": "otro", "park": "plaza",
        "commercial": "mercado", "cemetery": "otro"}
for f in json.load(open(f"{src}/base_land_use.geojson"))["features"]:
    p = f["properties"]
    nm = (p.get("names") or {}).get("primary")
    if not nm or p["class"] not in KIND or not osm_only(p):
        continue
    c = shape(f["geometry"]).representative_point()
    pois.append({"name": nm, "kind": KIND[p["class"]], "at": r5((c.x, c.y))})

ver = "2026-11-07"
snap = {"meta": {"fuente": "OpenStreetMap (extracto distribuido por Overture Maps, release 2026-11-18.0)",
                 "licencia": "ODbL 1.0 © colaboradores de OpenStreetMap", "fecha": ver, "bbox": BBOX},
        "roads": roads, "signals": signals, "pois": pois}
json.dump(snap, open(dst, "w"), ensure_ascii=False, separators=(",", ":"))
print(len(roads), "vías", len(signals), "semáforos", len(pois), "lugares")

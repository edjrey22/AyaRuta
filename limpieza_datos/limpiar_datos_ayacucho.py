"""Limpieza de los datos propios de Ayacucho para AyaRuta.

Lee ``AyaRuta/datos/crudos`` y escribe en ``AyaRuta/datos/limpios``. Recorta todo al Área Metropolitana
de Ayacucho (AMA): distritos de Ayacucho, Carmen Alto, San Juan Bautista, Jesús Nazareno y Andrés Avelino
Cáceres Dorregaray, según el proyecto de tesis.

Uso (desde AyaRuta/codigo):
    python limpieza_datos/limpiar_datos_ayacucho.py --datos ../datos

Requiere: pandas, openpyxl, shapely.
"""
from __future__ import annotations

import argparse
import gzip
import json
import unicodedata
from pathlib import Path

import pandas as pd
from shapely.geometry import Point, mapping, shape
from shapely.ops import unary_union
from shapely.prepared import prep

DISTRITOS_AMA = {
    "050101": "Ayacucho",
    "050104": "Carmen Alto",
    "050110": "San Juan Bautista",
    "050115": "Jesús Nazareno",
    "050116": "Andrés Avelino Cáceres Dorregaray",
}

# Clases de vía por las que circulan vehículos motorizados (se excluyen veredas, escaleras, senderos,
# ciclovías, trochas y vías peatonales).
CLASES_VEHICULARES = {
    "trunk", "primary", "secondary", "tertiary", "residential", "living_street", "unclassified", "service",
}


def sin_tildes(texto: str) -> str:
    texto = unicodedata.normalize("NFKD", str(texto))
    return "".join(c for c in texto if not unicodedata.combining(c)).upper().strip()


def snake(col: str) -> str:
    col = sin_tildes(col).lower().replace("¿", "").replace("?", "").replace("º", "").replace("°", "")
    out = "".join(c if c.isalnum() else "_" for c in col)
    while "__" in out:
        out = out.replace("__", "_")
    return out.strip("_")


def guardar_geojson(ruta: Path, features: list[dict], meta: dict) -> None:
    ruta.parent.mkdir(parents=True, exist_ok=True)
    with open(ruta, "w", encoding="utf-8") as f:
        json.dump({"type": "FeatureCollection", "meta": meta, "features": features}, f, ensure_ascii=False)


# --------------------------------------------------------------------------- límites
def limites(crudos: Path, limpios: Path):
    datos = json.load(open(crudos / "limites/overture_distritos_huamanga.geojson", encoding="utf-8"))
    por_nombre = {sin_tildes(f["properties"]["nombre"]): f for f in datos["features"]}
    feats, geoms = [], {}
    for ubigeo, nombre in DISTRITOS_AMA.items():
        f = por_nombre[sin_tildes(nombre)]
        g = shape(f["geometry"])
        geoms[ubigeo] = g
        feats.append({"type": "Feature", "geometry": mapping(g),
                      "properties": {"ubigeo": ubigeo, "distrito": nombre}})
    guardar_geojson(limpios / "limites/ama_distritos.geojson", feats,
                    {"fuente": datos["meta"]["fuente"], "licencia": "ODbL 1.0"})
    return geoms


class Ubicador:
    """Asigna el distrito del AMA a un punto o geometría (None si cae fuera)."""

    def __init__(self, geoms: dict):
        self.geoms = {k: (g, prep(g)) for k, g in geoms.items()}
        self.ama = unary_union(list(geoms.values()))
        self.ama_p = prep(self.ama)

    def distrito_de(self, geom) -> str | None:
        if not self.ama_p.intersects(geom):
            return None
        punto = geom.representative_point() if geom.geom_type != "Point" else geom
        for ubigeo, (_, gp) in self.geoms.items():
            if gp.contains(punto):
                return ubigeo
        # Geometría que cruza el borde con su punto representativo fuera: distrito con mayor intersección.
        return max(self.geoms, key=lambda k: self.geoms[k][0].intersection(geom).length
                   if geom.geom_type.endswith("LineString") else self.geoms[k][0].intersection(geom).area)


# --------------------------------------------------------------------------- OSM
def osm(crudos: Path, limpios: Path, ub: Ubicador) -> dict:
    resumen = {}
    meta = {"fuente": "OpenStreetMap vía Overture Maps (release 2026-11-18.0, datos OSM del 2026-11-07)",
            "licencia": "ODbL 1.0 © colaboradores de OpenStreetMap", "recorte": "Área Metropolitana de Ayacucho"}

    def recortar(nombre, archivo, transformar=None, filtro=None):
        abrir = gzip.open if archivo.endswith(".gz") else open
        with abrir(crudos / "osm" / archivo, "rt", encoding="utf-8") as f:
            feats = json.load(f)["features"]
        n0, salida, vistos = len(feats), [], set()
        for ft in feats:
            p = ft["properties"]
            if p.get("id") in vistos or ft.get("geometry") is None:
                continue
            if filtro and not filtro(p):
                continue
            g = shape(ft["geometry"])
            if g.is_empty:
                continue
            ubigeo = ub.distrito_de(g)
            if ubigeo is None:
                continue
            vistos.add(p.get("id"))
            props = transformar(p) if transformar else dict(p)
            props["ubigeo"] = ubigeo
            salida.append({"type": "Feature", "geometry": ft["geometry"], "properties": props})
        guardar_geojson(limpios / "osm" / f"ama_{nombre}.geojson", salida, meta)
        resumen[nombre] = (n0, len(salida))

    def nombre_de(p):
        return (p.get("names") or {}).get("primary")

    def via(p):
        vel = None
        for s in p.get("speed_limits") or []:
            mx = s.get("max_speed") or {}
            if mx.get("value"):
                vel = mx["value"] if mx.get("unit", "km/h") == "km/h" else round(mx["value"] * 1.609)
                break
        flags = {fl for r in p.get("road_flags") or [] for fl in r.get("values", [])}
        sentido_unico = any((a.get("access_type") == "denied" and (a.get("when") or {}).get("heading"))
                            for a in p.get("access_restrictions") or [])
        fuente = (p.get("sources") or [{}])[0].get("record_id")
        return {"id": p["id"], "osm_id": fuente, "nombre": nombre_de(p), "clase": p.get("class"),
                "vel_max_kmh": vel, "sentido_unico": sentido_unico, "es_puente": "is_bridge" in flags,
                "es_tunel": "is_tunnel" in flags,
                "conectores": [c["connector_id"] for c in p.get("connectors") or []]}

    def simple(p):
        return {"id": p["id"], "nombre": nombre_de(p), "subtipo": p.get("subtype"), "clase": p.get("class")}

    recortar("vias", "ayacucho_vias.geojson", via,
             lambda p: p.get("subtype") == "road" and p.get("class") in CLASES_VEHICULARES)
    recortar("intersecciones", "ayacucho_intersecciones.geojson")
    recortar("infraestructura", "ayacucho_infraestructura.geojson", simple)
    recortar("uso_suelo", "ayacucho_uso_suelo.geojson", simple)
    recortar("edificios", "ayacucho_edificios.geojson.gz",
             lambda p: {"id": p["id"], "clase": p.get("class"), "altura_m": p.get("height"),
                        "pisos": p.get("num_floors")})
    # Los edificios pesan mucho: se guardan comprimidos.
    ruta = limpios / "osm/ama_edificios.geojson"
    with open(ruta, "rb") as f, gzip.open(str(ruta) + ".gz", "wb") as g:
        g.write(f.read())
    ruta.unlink()
    return resumen


# --------------------------------------------------------------------------- INEI
def inei(crudos: Path, limpios: Path) -> int:
    df = pd.read_csv(crudos / "inei/huamanga_poblacion_distrital_2018_2022.csv", dtype={"ubigeo": str})
    df = df[df["ubigeo"].isin(DISTRITOS_AMA)].copy()
    df["distrito"] = df["ubigeo"].map(DISTRITOS_AMA)
    largo = df.melt(id_vars=["ubigeo", "distrito"], var_name="anio", value_name="poblacion")
    largo["anio"] = largo["anio"].str.replace("pob_", "").astype(int)
    largo = largo.sort_values(["ubigeo", "anio"]).reset_index(drop=True)
    (limpios / "inei").mkdir(parents=True, exist_ok=True)
    largo.to_csv(limpios / "inei/poblacion_ama_2018_2022.csv", index=False)
    return int(largo[largo.anio == 2022].poblacion.sum())


# --------------------------------------------------------------------------- Open-Meteo
def open_meteo(crudos: Path, limpios: Path) -> dict:
    df = pd.read_csv(crudos / "open_meteo/lluvia_ayacucho.csv", skiprows=3)
    df.columns = ["fecha_hora", "precipitacion_mm", "temperatura_c"]
    df["fecha_hora"] = pd.to_datetime(df["fecha_hora"])
    df = df.drop_duplicates("fecha_hora").sort_values("fecha_hora")
    df = df.set_index("fecha_hora").asfreq("h")
    faltantes = int(df.isna().any(axis=1).sum())
    # Valores físicamente imposibles se anulan antes de imputar.
    df.loc[(df.precipitacion_mm < 0) | (df.precipitacion_mm > 100), "precipitacion_mm"] = None
    df.loc[(df.temperatura_c < -15) | (df.temperatura_c > 40), "temperatura_c"] = None
    df["imputado"] = df.isna().any(axis=1)
    df["precipitacion_mm"] = df["precipitacion_mm"].fillna(0.0)
    df["temperatura_c"] = df["temperatura_c"].interpolate(limit_direction="both")
    df["llueve"] = df["precipitacion_mm"] >= 0.1
    df = df.reset_index()
    df["fecha_hora"] = df["fecha_hora"].dt.strftime("%Y-%m-%dT%H:%M-05:00")
    (limpios / "open_meteo").mkdir(parents=True, exist_ok=True)
    df.to_csv(limpios / "open_meteo/clima_horario_ayacucho.csv", index=False)
    return {"horas": len(df), "faltantes": faltantes, "desde": df.fecha_hora.iloc[0], "hasta": df.fecha_hora.iloc[-1]}


# --------------------------------------------------------------------------- ONSV
def onsv(crudos: Path, limpios: Path, ub: Ubicador) -> dict:
    base = crudos / "onsv_lima"
    sin = pd.read_excel(base / "BBDD_ONSV_siniestros_fatales_2021-2025_preliminar.xlsx", header=None)
    fila = sin.index[sin.iloc[:, 0].astype(str).str.contains("CÓDIGO SINIESTRO", na=False)][0]
    sin.columns = [snake(c) for c in sin.iloc[fila]]
    sin = sin.iloc[fila + 1:].dropna(subset=["codigo_siniestro"])
    for c in sin.columns:
        if sin[c].dtype == object:
            sin[c] = sin[c].map(lambda v: str(v).strip() if pd.notna(v) else None).replace({"": None})
    sin = sin.drop_duplicates("codigo_siniestro")
    sin = sin[(sin.departamento == "AYACUCHO") & (sin.provincia == "HUAMANGA")]
    nombre_a_ubigeo = {sin_tildes(n): u for u, n in DISTRITOS_AMA.items()}
    sin["ubigeo"] = sin["distrito"].map(lambda d: nombre_a_ubigeo.get(sin_tildes(d)))
    sin = sin[sin.ubigeo.notna()].copy()

    lat = [c for c in sin.columns if "latitud" in c][0]
    lon = [c for c in sin.columns if "longitud" in c][0]
    sin = sin.rename(columns={lat: "latitud", lon: "longitud"})
    sin["latitud"] = pd.to_numeric(sin.latitud, errors="coerce")
    sin["longitud"] = pd.to_numeric(sin.longitud, errors="coerce")
    # Coordenada válida solo si cae dentro del AMA; si no, se conserva el registro sin coordenadas.
    dentro = [pd.notna(a) and pd.notna(o) and ub.distrito_de(Point(o, a)) is not None
              for a, o in zip(sin.latitud, sin.longitud)]
    sin["coordenada_valida"] = dentro
    sin.loc[~sin.coordenada_valida, ["latitud", "longitud"]] = None

    fecha = pd.to_datetime(sin["fecha_siniestro"], dayfirst=True, errors="coerce")
    hora = sin["hora_siniestro"].astype(str).str.slice(0, 5)
    sin["fecha_hora"] = pd.to_datetime(fecha.dt.strftime("%Y-%m-%d") + " " + hora, errors="coerce")
    sin["anio"] = fecha.dt.year
    sin["dia_semana"] = fecha.dt.dayofweek
    sin["hora"] = sin["fecha_hora"].dt.hour
    for c in ["cantidad_de_fallecidos", "cantidad_de_lesionados", "cantidad_de_vehiculos_danados"]:
        sin[c] = pd.to_numeric(sin[c], errors="coerce").fillna(0).astype(int)
    sin = sin.sort_values("fecha_hora")
    codigos = set(sin.codigo_siniestro)

    salida = limpios / "onsv"
    salida.mkdir(parents=True, exist_ok=True)
    sin.to_csv(salida / "siniestros_fatales_ama_2021-2025.csv", index=False)

    res = {"siniestros": len(sin), "con_coordenadas": int(sin.coordenada_valida.sum())}
    for nombre, archivo in [("vehiculos", "BBDD_ONSV_vehiculos_2021-2025_preliminar.xlsx"),
                            ("personas", "BBDD_ONSV_personas_2021-2025_preliminar.xlsx")]:
        df = pd.read_excel(base / archivo, header=None)
        fila = df.index[df.iloc[:, 0].astype(str).str.contains("CÓDIGO SINIESTRO", na=False)][0]
        df.columns = [snake(c) for c in df.iloc[fila]]
        df = df.iloc[fila + 1:]
        df = df[df.codigo_siniestro.astype(str).str.strip().isin(codigos)].drop_duplicates()
        df.to_csv(salida / f"{nombre}_siniestros_ama_2021-2025.csv", index=False)
        res[nombre] = len(df)
    return res


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--datos", type=Path, default=Path(__file__).resolve().parents[2] / "datos")
    args = ap.parse_args()
    crudos, limpios = args.datos / "crudos", args.datos / "limpios"
    geoms = limites(crudos, limpios)
    ub = Ubicador(geoms)
    print("OSM (antes, después):", osm(crudos, limpios, ub))
    print("Población AMA 2022:", inei(crudos, limpios))
    print("Open-Meteo:", open_meteo(crudos, limpios))
    print("ONSV:", onsv(crudos, limpios, ub))


if __name__ == "__main__":
    main()

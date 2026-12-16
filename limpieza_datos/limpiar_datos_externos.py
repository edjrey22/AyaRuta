"""Limpieza de los conjuntos externos que se usan solo para entrenar modelos de AyaRuta.

Criterio: ninguno de estos conjuntos describe Ayacucho, así que no se trasladan a sus calles. Se depuran para
entrenar (transferencia de aprendizaje) y la evaluación en Ayacucho usa solo datos locales.

- Panamá (Mendeley): corpus de avisos en español para el clasificador semántico de incidentes.
- LargeST SD 2019: series de flujo para preentrenar el pronóstico del tiempo de viaje.

Uso (desde AyaRuta/codigo):
    python limpieza_datos/limpiar_datos_externos.py --datos ../datos
"""
from __future__ import annotations

import argparse
import re
import unicodedata
from pathlib import Path

import numpy as np
import pandas as pd

SEMILLA = 42
URL = re.compile(r"https?://\S+|www\.\S+")
MENCION = re.compile(r"@\w+")
NO_LETRA = re.compile(r"[^a-z0-9ñ ]+")


def normalizar(texto: str) -> str:
    texto = URL.sub(" ", str(texto))
    texto = MENCION.sub(" ", texto).replace("#", " ").lower()
    texto = texto.replace("ñ", "\0")
    texto = "".join(c for c in unicodedata.normalize("NFKD", texto) if not unicodedata.combining(c))
    texto = NO_LETRA.sub(" ", texto.replace("\0", "ñ"))
    return " ".join(texto.split())


def a_bool(serie: pd.Series) -> pd.Series:
    return serie.astype(str).str.strip().str.lower().eq("true")


def panama(crudos: Path, limpios: Path) -> dict:
    df = pd.read_csv(crudos / "incidentes_panama/2_preliminar_data_192707.csv", dtype=str, keep_default_na=False)
    n0 = len(df)
    df = df[~df.tweet_text.str.startswith("RT ")]
    etiquetas = {"isincident": "es_incidente", "isaccident": "es_accidente",
                 "isobstacle": "es_obstaculo", "isdanger": "es_peligro"}
    out = pd.DataFrame({
        "id": df.tweet_id,
        "fecha_hora": pd.to_datetime(df.tweet_created, utc=True).dt.tz_convert("America/Panama"),
        "texto": df.tweet_text.str.replace(r"\s+", " ", regex=True).str.strip(),
    })
    out["texto_norm"] = df.tweet_text.map(normalizar)
    for viejo, nuevo in etiquetas.items():
        out[nuevo] = a_bool(df[viejo])
    # Coherencia: un accidente, obstáculo o peligro siempre es incidente.
    incoherentes = int((~out.es_incidente & out[["es_accidente", "es_obstaculo", "es_peligro"]].any(axis=1)).sum())
    out.loc[out[["es_accidente", "es_obstaculo", "es_peligro"]].any(axis=1), "es_incidente"] = True
    out = out[out.texto_norm.str.split().str.len() >= 3]
    # Duplicados de texto: se queda la primera aparición con la etiqueta más frecuente para ese texto.
    cols = list(etiquetas.values())
    out["_combo"] = out[cols].astype(int).astype(str).agg("".join, axis=1)
    moda = out.groupby("texto_norm")["_combo"].agg(lambda s: s.value_counts().index[0])
    out = out[out._combo == out.texto_norm.map(moda)].drop_duplicates("texto_norm").drop(columns="_combo")
    # Partición estratificada 80/10/10 por la etiqueta principal.
    rng = np.random.default_rng(SEMILLA)
    out["particion"] = "entrenamiento"
    for _, idx in out.groupby("es_incidente").groups.items():
        idx = rng.permutation(np.asarray(idx))
        n = len(idx)
        out.loc[idx[: n // 10], "particion"] = "prueba"
        out.loc[idx[n // 10: n // 5], "particion"] = "validacion"
    out = out.sort_values("fecha_hora")
    out["fecha_hora"] = out.fecha_hora.dt.strftime("%Y-%m-%dT%H:%M:%S%z")
    destino = limpios / "avisos_texto"
    destino.mkdir(parents=True, exist_ok=True)
    out.to_csv(destino / "avisos_panama_entrenamiento.csv", index=False)
    pal = pd.read_csv(crudos / "incidentes_panama/stop_words.csv", header=None, names=["palabra"])
    pal["palabra"] = pal.palabra.map(normalizar)
    pal[pal.palabra != ""].drop_duplicates().to_csv(destino / "palabras_vacias_es.csv", index=False)
    return {"entrada": n0, "salida": len(out), "incidentes": int(out.es_incidente.sum()),
            "etiquetas_corregidas": incoherentes, **out.particion.value_counts().to_dict()}


def largest(crudos: Path, limpios: Path, max_faltante: float = 0.2) -> dict:
    z = np.load(crudos / "largest/largest_sd_2019.npz")
    flujo, tiempo = z["flujo"].astype(np.float32), z["tiempo"]
    meta = pd.read_csv(crudos / "largest/sd_meta.csv")
    flujo[(flujo < 0)] = np.nan
    faltante = np.isnan(flujo).mean(axis=0)
    keep = faltante <= max_faltante
    flujo, meta = flujo[:, keep], meta[keep].reset_index(drop=True)
    observado = ~np.isnan(flujo)
    df = pd.DataFrame(flujo)
    # 1) Huecos de hasta 1 h: interpolación lineal en el tiempo.
    df = df.interpolate(limit=12, limit_area="inside")
    # 2) Resto: promedio del mismo sensor en la misma franja de 5 min del mismo día de la semana.
    t = pd.to_datetime(tiempo, utc=True).tz_convert("America/Los_Angeles")
    franja = (t.dayofweek * 288 + t.hour * 12 + t.minute // 5).to_numpy()
    perfil = df.groupby(franja).transform("mean")
    df = df.fillna(perfil).fillna(df.mean())
    destino = limpios / "largest"
    destino.mkdir(parents=True, exist_ok=True)
    np.savez_compressed(destino / "largest_sd_2019_limpio.npz", flujo=df.to_numpy(np.float32),
                        observado=observado, tiempo=tiempo,
                        sensores=meta.ID.to_numpy(), media=np.float32(df.to_numpy().mean()),
                        desv=np.float32(df.to_numpy().std()))
    meta.to_csv(destino / "sensores_sd_limpio.csv", index=False)
    return {"sensores": int(keep.sum()), "descartados": int((~keep).sum()),
            "faltante_original": round(float(1 - observado.mean()), 4)}


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--datos", type=Path, default=Path(__file__).resolve().parents[2] / "datos")
    args = ap.parse_args()
    crudos, limpios = args.datos / "crudos", args.datos / "limpios"
    print("Panamá:", panama(crudos, limpios))
    print("LargeST:", largest(crudos, limpios))


if __name__ == "__main__":
    main()

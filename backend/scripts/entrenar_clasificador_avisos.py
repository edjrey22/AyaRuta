"""Entrena el clasificador de avisos viales con publicaciones reales de Panamá (spec 008).

Naive Bayes multinomial (unigramas + bigramas) implementado con NumPy:
  * `incidente`: ¿el texto reporta un incidente vial? (binario)
  * `tipo`: accidente | obstaculo | peligro (solo textos de incidente con una única etiqueta)
Usa las particiones del conjunto limpio (entrenamiento / validación / prueba) y guarda el modelo como JSON
(vocabulario y log-probabilidades) para inferencia en Python puro dentro del dominio.

Uso: python scripts/entrenar_clasificador_avisos.py --datos ../../datos/limpios/avisos_texto
"""
from __future__ import annotations

import argparse
import csv
import json
import sys
from collections import Counter
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app.domain.semantic.classifier import tokenize  # noqa: E402

RAIZ = Path(__file__).resolve().parents[1]
SALIDA_MODELO = RAIZ / "app" / "infrastructure" / "models" / "clasificador_avisos.json"
SALIDA_RESULTADOS = RAIZ.parent / "docs" / "resultados" / "clasificador_avisos.json"
MAX_VOCAB = 12000
MIN_DF = 5


def entrenar_nb(docs: list[list[str]], y: list[str], vocab: dict[str, int], alpha: float = 1.0):
    clases = sorted(set(y))
    counts = np.zeros((len(clases), len(vocab)))
    for toks, c in zip(docs, y, strict=True):
        ci = clases.index(c)
        for t in toks:
            j = vocab.get(t)
            if j is not None:
                counts[ci, j] += 1
    logp = np.log((counts + alpha) / (counts.sum(1, keepdims=True) + alpha * len(vocab)))
    prior = np.log(np.array([y.count(c) for c in clases]) / len(y))
    return clases, prior, logp


def predecir(docs, vocab, clases, prior, logp):
    out = []
    for toks in docs:
        s = prior.copy()
        for t in toks:
            j = vocab.get(t)
            if j is not None:
                s += logp[:, j]
        out.append(clases[int(np.argmax(s))])
    return out


def metricas(y, yhat, positiva=None) -> dict:
    clases = sorted(set(y) | set(yhat))
    res = {"exactitud": round(sum(a == b for a, b in zip(y, yhat, strict=True)) / len(y), 4), "por_clase": {}}
    f1s = []
    for c in clases:
        tp = sum(a == c and b == c for a, b in zip(y, yhat, strict=True))
        fp = sum(a != c and b == c for a, b in zip(y, yhat, strict=True))
        fn = sum(a == c and b != c for a, b in zip(y, yhat, strict=True))
        p = tp / (tp + fp) if tp + fp else 0.0
        r = tp / (tp + fn) if tp + fn else 0.0
        f1 = 2 * p * r / (p + r) if p + r else 0.0
        f1s.append(f1)
        res["por_clase"][c] = {"precision": round(p, 4), "recall": round(r, 4), "f1": round(f1, 4), "n": tp + fn}
    res["f1_macro"] = round(sum(f1s) / len(f1s), 4)
    return res


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--datos", required=True)
    a = ap.parse_args()
    d = Path(a.datos)
    stop = {r["palabra"] for r in csv.DictReader(open(d / "palabras_vacias_es.csv", encoding="utf-8"))}
    csv.field_size_limit(10**9)
    filas = list(csv.DictReader(open(d / "avisos_panama_entrenamiento.csv", encoding="utf-8")))
    for r in filas:
        r["tok"] = tokenize(r["texto_norm"], stop)
    part = {p: [r for r in filas if r["particion"] == p] for p in ("entrenamiento", "validacion", "prueba")}
    df = Counter(t for r in part["entrenamiento"] for t in set(r["tok"]))
    vocab_list = [t for t, n in df.most_common() if n >= MIN_DF][:MAX_VOCAB]
    vocab = {t: i for i, t in enumerate(vocab_list)}

    def etiqueta_tipo(r):
        tipos = [k for k in ("accidente", "obstaculo", "peligro") if r[f"es_{k}"] == "True"]
        return tipos[0] if len(tipos) == 1 else None

    modelo = {"fuente": "Mendeley Data tmwrd45m7x v2 (publicaciones de tránsito, Panamá 2014–2022), CC BY 4.0",
              "vocabulario": vocab_list, "palabras_vacias": sorted(stop), "tareas": {}}
    resultados = {"n": {p: len(v) for p, v in part.items()}, "vocabulario": len(vocab_list), "tareas": {}}
    tareas = {
        "incidente": lambda r: "si" if r["es_incidente"] == "True" else "no",
        "tipo": etiqueta_tipo,
    }
    for nombre, f in tareas.items():
        tr = [(r["tok"], f(r)) for r in part["entrenamiento"] if f(r)]
        clases, prior, logp = entrenar_nb([t for t, _ in tr], [y for _, y in tr], vocab)
        modelo["tareas"][nombre] = {"clases": clases, "log_prior": [round(float(v), 5) for v in prior],
                                    "log_prob": [[round(float(v), 4) for v in fila] for fila in logp]}
        resultados["tareas"][nombre] = {}
        for p in ("validacion", "prueba"):
            ev = [(r["tok"], f(r)) for r in part[p] if f(r)]
            yhat = predecir([t for t, _ in ev], vocab, clases, prior, logp)
            resultados["tareas"][nombre][p] = metricas([y for _, y in ev], yhat)
        mayoritaria = Counter(y for _, y in tr).most_common(1)[0][0]
        ev = [f(r) for r in part["prueba"] if f(r)]
        resultados["tareas"][nombre]["prueba_linea_base_mayoritaria"] = metricas(ev, [mayoritaria] * len(ev))
        print(nombre, resultados["tareas"][nombre]["prueba"]["f1_macro"],
              "base:", resultados["tareas"][nombre]["prueba_linea_base_mayoritaria"]["f1_macro"])
    SALIDA_MODELO.write_text(json.dumps(modelo, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    SALIDA_RESULTADOS.write_text(json.dumps(resultados, ensure_ascii=False, indent=2), encoding="utf-8")
    print("modelo ->", SALIDA_MODELO, round(SALIDA_MODELO.stat().st_size / 1e6, 2), "MB")


if __name__ == "__main__":
    main()

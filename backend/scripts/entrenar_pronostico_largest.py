"""Entrena el modelo de pronóstico de volumen a 15, 30 y 60 min con LargeST (SD 2019) — spec 007.

Modelo: regresión lineal regularizada (ridge) por horizonte sobre el volumen normalizado por sensor
    ŷ(t+h) = b0 + b1·y(t) + b2·y(t−15) + b3·y(t−30) + b4·y(t−45) + b5·P(t+h) + b6·P(t)
donde y = volumen / media del sensor y P = perfil semanal normalizado (168 franjas hora-semana).
Partición temporal: enero–octubre para entrenar y noviembre–diciembre para evaluar (sin fuga).
Salidas: app/infrastructure/models/pronostico_largest.json y docs/resultados/pronostico_largest.json

Uso: python scripts/entrenar_pronostico_largest.py --npz ../../datos/limpios/largest/largest_sd_2019_limpio.npz
"""
from __future__ import annotations

import argparse
import json
from datetime import UTC, datetime
from pathlib import Path

import numpy as np

RAIZ = Path(__file__).resolve().parents[1]
SALIDA_MODELO = RAIZ / "app" / "infrastructure" / "models" / "pronostico_largest.json"
SALIDA_RESULTADOS = RAIZ.parent / "docs" / "resultados" / "pronostico_largest.json"
HORIZONTES = {15: 1, 30: 2, 60: 4}  # minutos -> pasos de 15 min
LAGS = 4
RIDGE = 1.0


def metricas(y: np.ndarray, yhat: np.ndarray) -> dict:
    nz = y > 0.05
    return {"mae": float(np.mean(np.abs(y - yhat))), "rmse": float(np.sqrt(np.mean((y - yhat) ** 2))),
            "mape": float(100 * np.mean(np.abs((y[nz] - yhat[nz]) / y[nz])))}


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--npz", required=True)
    ap.add_argument("--sensores", type=int, default=250, help="sensores muestreados (semilla 42)")
    a = ap.parse_args()
    d = np.load(a.npz)
    flujo = d["flujo"]  # (105120, S) vehículos por 5 min
    t = d["tiempo"].astype("datetime64[ns]")
    rng = np.random.default_rng(42)
    cols = np.sort(rng.choice(flujo.shape[1], size=min(a.sensores, flujo.shape[1]), replace=False))
    f = flujo[:, cols].astype(np.float64)
    n = (f.shape[0] // 3) * 3
    q = f[:n].reshape(-1, 3, f.shape[1]).sum(axis=1)  # vehículos por 15 min
    tq = t[:n:3]
    meses = tq.astype("datetime64[M]").astype(int) % 12 + 1
    entrenar = meses <= 10
    escala = q[entrenar].mean(axis=0)
    y = q / escala  # volumen normalizado por sensor
    dow = ((tq.astype("datetime64[D]").astype(int) + 3) % 7)  # 1970-01-01 fue jueves -> lunes = 0
    hora = (tq.astype("datetime64[h]").astype(int)) % 24
    how = dow * 24 + hora
    perfil = np.array([y[entrenar & (how == k)].mean() for k in range(168)])

    modelo = {"tipo": "ridge_por_horizonte", "paso_min": 15, "lags": LAGS,
              "perfil_hora_semana": [round(float(v), 5) for v in perfil], "coeficientes": {},
              "fuente": "LargeST, subconjunto SD 2019 (Liu et al., 2023), CC BY-NC 4.0",
              "entrenado": datetime.now(UTC).date().isoformat(),
              "columnas": ["sesgo", "y_t", "y_t-15", "y_t-30", "y_t-45", "perfil_t+h", "perfil_t"]}
    resultados = {"sensores": int(len(cols)), "intervalos_15min": int(len(tq)),
                  "particion": "entrenamiento ene–oct 2019, prueba nov–dic 2019", "horizontes": {}}
    for hmin, k in HORIZONTES.items():
        idx = np.arange(LAGS - 1, len(tq) - k)
        X_parts = [np.ones((len(idx), y.shape[1]))]
        X_parts += [y[idx - j] for j in range(LAGS)]
        S = y.shape[1]
        X_parts += [perfil[how[idx + k]][:, None].repeat(S, 1), perfil[how[idx]][:, None].repeat(S, 1)]
        X = np.stack(X_parts, axis=-1)  # (T, S, F)
        Y = y[idx + k]
        tr = entrenar[idx + k] & entrenar[idx]
        te = ~entrenar[idx]
        Xtr, Ytr = X[tr].reshape(-1, X.shape[-1]), Y[tr].reshape(-1)
        A = Xtr.T @ Xtr + RIDGE * np.eye(X.shape[-1])
        A[0, 0] -= RIDGE  # no se regulariza el sesgo
        w = np.linalg.solve(A, Xtr.T @ Ytr)
        Xte, Yte = X[te].reshape(-1, X.shape[-1]), Y[te].reshape(-1)
        pred = Xte @ w
        persistencia = Xte[:, 1]
        perf = Xte[:, LAGS + 1]
        mezcla = 0.8 * persistencia + 0.2 * perf  # modelo base anterior (SeasonalBlend)
        a_vh = escala.mean() * 4  # de normalizado a veh/h promedio de un sensor
        r = {"modelo": metricas(Yte, pred), "persistencia": metricas(Yte, persistencia),
             "perfil_semanal": metricas(Yte, perf), "mezcla_estacional_base": metricas(Yte, mezcla)}
        for v in r.values():
            v["mae_veh_h"] = round(v["mae"] * a_vh, 1)
            v["rmse_veh_h"] = round(v["rmse"] * a_vh, 1)
            for kk in ("mae", "rmse", "mape"):
                v[kk] = round(v[kk], 4)
        r["mejora_mae_vs_persistencia_pct"] = round(100 * (1 - r["modelo"]["mae"] / r["persistencia"]["mae"]), 1)
        resultados["horizontes"][str(hmin)] = r
        modelo["coeficientes"][str(hmin)] = [round(float(c), 6) for c in w]
        print(hmin, "min:", r["modelo"], "persistencia:", r["persistencia"]["mae"])
    SALIDA_MODELO.parent.mkdir(parents=True, exist_ok=True)
    SALIDA_MODELO.write_text(json.dumps(modelo, ensure_ascii=False, indent=1), encoding="utf-8")
    SALIDA_RESULTADOS.write_text(json.dumps(resultados, ensure_ascii=False, indent=2), encoding="utf-8")
    print("modelo ->", SALIDA_MODELO)


if __name__ == "__main__":
    main()

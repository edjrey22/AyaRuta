# Criterio 13 · Pruebas de carga con k6

Scripts en `tests/load/k6/` (umbrales = RNF-01 y RNF-03):

| Script | Perfil | Umbrales |
|---|---|---|
| `smoke.js` | 2 VU, 30 s (en cada despliegue) | errores < 1 %, p95 ruta < 800 ms, p95 mapa < 300 ms, checks > 99 % |
| `load.js` | rampa a 100 VU, meseta, bajada | ídem |
| `stress.js` | 100 → 400 VU | errores < 5 %, p99 < 3 s |
| `spike.js` | 20 → 500 VU en 10 s (salida de un evento masivo) | errores < 5 % |
| `soak.js` | 60 VU durante 2 h | ídem carga |
| `alerts_write.js` | 20 VU autenticados escribiendo avisos | errores < 1 % |

Cada iteración simula a un conductor: mapa de calor → ruta dinámica (comprueba que no sea más lenta
que la estática) → avisos activos.

## Resultados (13/12/2026, k6 v1.5.0)
Entorno: un solo host de 4 vCPU con la API (Uvicorn, 4 workers), PostgreSQL 16 y Redis 7, grafo de
demostración de 49 intersecciones y 168 aristas con 7 días de observaciones (28 392 filas).

| Prueba | Peticiones | Tasa | p95 total | p95 `/routes` | p95 `/heatmap` | Errores | Umbrales |
|---|---|---|---|---|---|---|---|
| Humo (2 VU, 30 s) | 180 | 5,9/s | 8,9 ms | 9,9 ms | 6,5 ms | 0 % | Cumplen |
| Carga (100 VU, 2,5 min) | 17 994 | 119/s | 13,8 ms | 18,3 ms | 11,2 ms | 0 % | Cumplen |
| Escritura de avisos (20 VU, 1 min) | 602 | 9,8/s | 91,0 ms | — | — | 0 % | Cumplen |
| Picos (500 VU) | 33 084 | 235/s | 1 467 ms | — | — | 0,14 % | Errores < 5 % cumple; latencia supera 800 ms |

Gráfico: `../resultados/fig_k6_p95.png`. Salidas completas: `evidencias/` y `tests/load/resultados/*.json`.

## Interpretación
- Con la carga esperada de hora punta (100 usuarios) el sistema queda muy por debajo de los umbrales.
- En el pico de 500 usuarios un único host se satura (p95 1,47 s): es el punto de quiebre de una
  réplica y el dato que dimensiona el HPA (3 réplicas mínimas, hasta 20). La caché de borde del CDN,
  no presente en esta prueba local, absorbería además la mayor parte de las peticiones a `/heatmap`.

## Cómo ejecutar
```bash
k6 run tests/load/k6/smoke.js
BASE_URL=https://staging-api.ayaruta.pe VUS=100 k6 run tests/load/k6/load.js
```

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

## Resultados en la red vial real del AMA (16/12/2026, k6 v1.5.0)
Entorno: un solo host de 4 vCPU con la API (Uvicorn, 4 workers), PostgreSQL 16, Redis 7 y el propio
k6; red real de 4 760 intersecciones y 12 478 aristas (spec 006) con observaciones sintéticas de hora
punta. Pares origen-destino de 3 a 5 km tomados del experimento de `docs/resultados/ama`.

| Prueba | Peticiones | Tasa | p95 total | p95 `/routes` | p95 `/heatmap` | Errores | Umbrales |
|---|---|---|---|---|---|---|---|
| Humo (2 VU, 30 s) | 174 | 5.7/s | 40.1 ms | 41.0 ms | 13.3 ms | 0 % | Cumplen |
| Carga (100 VU, 4.5 min) | 29,103 | 107.2/s | 346.0 ms | 451.0 ms | 267.2 ms | 0 % | Cumplen |
| Escritura de avisos (20 VU, 1 min) | 587 | 9.4/s | 182.2 ms | — | — | 0 % | Cumplen |
| Picos (500 VU) | 14,595 | 104.2/s | 4,230 ms | — | — | 0 % | Errores < 5 % cumple; latencia supera 800 ms |

La primera corrida de carga falló el umbral del mapa de calor (p95 476.3 ms): la respuesta de 386 kB
se serializaba tres veces (validación, ETag y salida) y GZip usaba el nivel 9. Se corrigió
serializando una vez (`_cacheable_json`), redondeando las coordenadas a 6 decimales y usando
`compresslevel=5`; la respuesta comprimida pasó a 46 kB.

Resultados anteriores con la malla de demostración de 49 intersecciones (13/12/2026): carga 100 VU
con p95 de 13.8 ms; picos 500 VU con p95 de 1,467.5 ms.

Gráfico: `../resultados/fig_k6_p95.png`. Salidas completas: `evidencias/`.

## Interpretación
- Con la carga esperada de hora punta (100 usuarios) la API cumple los umbrales sobre la red real.
- En el pico de 500 usuarios un único host se satura (p95 4.2 s) sin errores: es el punto de quiebre
  de una réplica y el dato que dimensiona el escalado horizontal. En producción, el Worker de
  Cloudflare absorbe las lecturas de `/heatmap`, `/hotspots` y `/risk`, que no llegan al origen.

## Cómo ejecutar
```bash
k6 run tests/load/k6/smoke.js
BASE_URL=https://ayaruta-api.<subdominio>.workers.dev VUS=100 k6 run tests/load/k6/load.js
```

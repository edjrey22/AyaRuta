# 007 · Plan técnico

## Modelo de volumen (M4)
- **Datos:** LargeST, subconjunto San Diego 2019 (datos/limpios/largest): 250 sensores
  muestreados con semilla 42, agregados a 15 min (35040 intervalos).
- **Normalización:** volumen / media del sensor en entrenamiento, para que los coeficientes sean
  transferibles a vías de otra escala (las aristas del AMA).
- **Modelo:** regresión ridge por horizonte con 4 rezagos de 15 min y el perfil semanal (168 franjas).
  Es interpretable y se evalúa en milisegundos en Python puro (`RidgeHorizonModel`, dominio).
- **Partición temporal:** entrenamiento ene–oct 2019, prueba nov–dic 2019 (sin fuga de información).
- **Script:** `backend/scripts/entrenar_pronostico_largest.py` → `app/infrastructure/models/pronostico_largest.json`
  y `docs/resultados/pronostico_largest.json`.

### Resultados en el conjunto de prueba (volumen normalizado)
| Horizonte | MAE modelo | MAE persistencia | MAE mezcla base (v1) | MAPE modelo | Mejora MAE vs persistencia |
|---|---|---|---|---|---|
| 15 min | 0.0705 | 0.0733 | 0.0787 | 10.0575 % | 3.8 % |
| 30 min | 0.0924 | 0.1048 | 0.101 | 13.6838 % | 11.8 % |
| 60 min | 0.1091 | 0.1663 | 0.1459 | 17.0353 % | 34.4 % |

## Clima (capacidad)
- **Regla:** HCM 2010 (cap. 10): lluvia ligera (< 2,5 mm/h) reduce la capacidad ≈ 8 %; moderada o
  intensa ≈ 14 % (`weather_capacity_factor`, dominio).
- **Proveedores (puerto `WeatherProvider`):** `OpenMeteoWeather` (pronóstico en vivo, caché 30 min) con
  respaldo `ClimatologyWeather`, construida con `scripts/construir_climatologia.py` desde 25 872 horas de
  Open-Meteo para Ayacucho (2024–2026): probabilidad de lluvia y factor esperado por mes y hora local.
- **Configuración:** `AYARUTA_FORECAST_MODEL` ∈ {ridge, blend}, `AYARUTA_WEATHER_SOURCE` ∈ {openmeteo, climatologia, none}.

## Limitación declarada
El patrón temporal se aprende en autopistas de San Diego; en el AMA se transfiere la dinámica de corto
plazo (rezagos) y el perfil se reemplazará por el aprendido de los conteos del módulo de visión
cuando haya al menos cuatro semanas de datos locales.

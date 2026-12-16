# 007 · Pronóstico entrenado con datos reales y efecto de la lluvia

**Objetivo de tesis:** OE3 — pronosticar el tiempo de viaje por arista a 15, 30 y 60 minutos.

## Historias
- **HU-15** Como conductor quiero que el pronóstico de tráfico use un modelo entrenado con datos reales,
  para confiar en la ruta sugerida.
- **HU-16** Como conductor quiero que la app considere la lluvia, porque en temporada de lluvias las vías de
  Ayacucho se congestionan más.

## Criterios de aceptación
```gherkin
Escenario: el modelo entrenado supera a la persistencia
  Dado el conjunto de prueba de LargeST (noviembre y diciembre de 2019)
  Entonces el MAE del modelo es menor que el de la persistencia en 15, 30 y 60 minutos

Escenario: el pronóstico sigue la tendencia reciente
  Dada una arista cuyo volumen viene subiendo
  Entonces el volumen pronosticado es mayor que el de una arista con volumen estable

Escenario: la lluvia reduce la capacidad
  Dada una precipitación de 1 mm/h
  Entonces la capacidad efectiva baja 8 % y con 5 mm/h baja 14 %
  Y el tiempo de viaje pronosticado aumenta

Escenario: sin conexión con Open-Meteo
  Cuando el servicio de clima no responde
  Entonces se usa la climatología horaria de Ayacucho y la API sigue respondiendo
```
Pruebas: `test_trained_model_has_three_horizons_and_beats_persistence`, `test_ridge_follows_recent_rise`,
`test_weather_capacity_factor`, `test_rain_increases_travel_time`, `test_open_meteo_live_and_fallback`,
`test_climatology_uses_local_month_and_hour`.

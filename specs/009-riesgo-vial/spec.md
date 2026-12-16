# 009 · Capa de riesgo vial con siniestros reales del ONSV

**Objetivo de tesis:** complementa OE2 (puntos críticos): además de la congestión, el conductor ve dónde
ocurrieron siniestros fatales en el AMA.

## Historias
- **HU-19** Como conductor quiero ver en el mapa los lugares con siniestros fatales y saber si mi ruta pasa
  cerca de ellos, para manejar con más precaución.

## Criterios de aceptación
```gherkin
Escenario: capa de riesgo
  Cuando consulto GET /api/v1/risk
  Entonces recibo los 42 siniestros fatales georreferenciados del ONSV (2021–2025) en el AMA
  Y su agregación por celda H3 con siniestros, fallecidos y lesionados
  Y la distribución por hora del día (24 valores)
  Y la respuesta es cacheable en el CDN (ETag y Cache-Control de larga duración)

Escenario: exposición de la ruta
  Cuando calculo una ruta
  Entonces la respuesta incluye fatal_crashes_nearby: siniestros a menos de 100 m del recorrido
```
Pruebas: `test_risk_cells_aggregate_by_h3`, `test_crashes_near_path_radius`, `test_risk_endpoint_real_onsv_data`,
`test_route_reports_fatal_crashes_nearby`.

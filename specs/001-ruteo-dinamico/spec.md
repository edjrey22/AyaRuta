# 001 · Ruteo dinámico que evita la congestión

**Objetivo de tesis:** OE4 — determinar el efecto del ruteo dinámico sobre el tiempo de traslado
y la exposición a aristas saturadas frente al ruteo estático.

## Historias de usuario
- **HU-03** Como conductor quiero que la app me indique la ruta más rápida considerando el tráfico
  de los próximos minutos, para llegar antes.
- **HU-04** Como conductor quiero comparar la ruta sugerida con mi ruta habitual, para decidir con
  evidencia.

## Criterios de aceptación
```gherkin
Escenario: la ruta dinámica nunca es más lenta que la estática
  Dado un origen y un destino dentro del Área Metropolitana
  Cuando solicito GET /api/v1/routes con mode=dynamic
  Entonces comparison.dynamic_eta_s <= comparison.static_eta_s
  Y la respuesta incluye eta_s, free_flow_s, delay_s, tti y saturated_pct

Escenario: la ruta evita una vía cerrada
  Dado un aviso activo de cierre total sobre la arista E
  Cuando recalculo la ruta
  Entonces la arista E no forma parte de la ruta
  Y alerts_avoided >= 1

Escenario: parámetros inválidos
  Cuando envío mode=teleport o una latitud fuera de [-90, 90]
  Entonces recibo 422

Escenario: rendimiento
  Con 100 usuarios concurrentes el p95 de /routes es menor a 800 ms
```
Pruebas: `test_dynamic_route_is_not_slower_than_static`, `test_alert_closure_changes_route_and_invalidates_cache`,
`test_route_param_validation`, `tests/load/k6/load.js` (umbral `p(95)<800`).

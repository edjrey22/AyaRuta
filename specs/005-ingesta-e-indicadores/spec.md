# 005 · Ingesta de conteos vehiculares e indicadores de eficiencia

## Contexto
El mapa de calor y el pronóstico necesitan volúmenes por arista. Estos llegan por lotes desde el
módulo de visión (YOLO11 + ByteTrack sobre cámaras) o desde la simulación SUMO. Para evaluar la
variable dependiente de la tesis, cada ruta calculada se registra y se resume en indicadores.

## Historias
- **HU-10** Como operador quiero cargar por lotes los conteos de vehículos por vía, para que el mapa y
  las rutas reflejen el tráfico actual.
- **HU-11** Como conductor o investigador quiero consultar los indicadores de eficiencia (tiempo de
  viaje, TTI y porcentaje de recorrido saturado) de las rutas dinámicas y estáticas.

## Criterios de aceptación
```gherkin
Escenario: solo un operador o administrador puede ingerir conteos
  Dado un conductor autenticado
  Cuando envía un lote a POST /observations
  Entonces recibe 403

Escenario: un lote válido se acepta y refresca el mapa
  Dado un operador autenticado
  Cuando envía conteos de aristas existentes
  Entonces recibe 202 con el número de registros aceptados
  Y se invalidan las cachés "edgestate" y "heatmap"

Escenario: aristas inexistentes
  Cuando el lote incluye una arista que no existe
  Entonces recibe 422 y no se guarda nada del lote

Escenario: indicadores por modo
  Dado que se calcularon rutas en modo dinámico y estático
  Cuando consulto GET /stats?mode=dynamic
  Entonces obtengo solo los viajes dinámicos con su TTI medio (≥ 1)
```
Pruebas: `test_observation_ingest_requires_operator`, `test_route_logs_trip_and_stats`.

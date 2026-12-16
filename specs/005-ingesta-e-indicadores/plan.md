# 005 · Plan técnico

- **Ingesta:** `POST /api/v1/observations`, lote de hasta 5000 elementos validado con Pydantic.
  Se verifica que todas las aristas existan antes de escribir (todo o nada).
- **Almacenamiento:** `traffic_observations`, particionada por mes en PostgreSQL
  (`database/migrations/V2__particionamiento_observaciones.sql`) para que crezca sin degradar consultas.
- **Coherencia de caché:** tras escribir se incrementa la versión de `edgestate` y `heatmap`
  (invalidación por versión, `services/cache.py`).
- **Indicadores:** cada `GET /routes` inserta una fila en `trip_logs`; `GET /stats` agrega por modo
  (media de ETA, TTI, % saturado y tiempo de cálculo) leyendo de la réplica de lectura.
- **Seguridad:** `require_role("operador", "admin")`.

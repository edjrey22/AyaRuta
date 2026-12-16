# Criterio 9 · Escalabilidad de la base de datos

Motor: **PostgreSQL 16**. Migraciones versionadas en `database/migrations/` (aplicadas y verificadas
en PostgreSQL 16 real con `database/scripts/migrar.sh`).

## Estimación de crecimiento
`traffic_observations` recibe ~1 fila por arista y minuto. Con ~6 000 aristas en el Área
Metropolitana: ~8,6 millones de filas por día y ~260 millones por mes. Es la tabla que define la estrategia.

## Estrategias
| Estrategia | Implementación | Beneficio |
|---|---|---|
| **Particionamiento por rango mensual** | `V2__particionamiento_observaciones.sql`, función `ensure_observation_partitions()` | Poda de particiones en consultas por fecha; índices pequeños |
| **Retención O(1)** | `detach_old_observation_partitions(13)` + archivo en almacenamiento frío | Borrar un mes es `DETACH`, no `DELETE` masivo |
| Índice **BRIN** en `observed_at` | V2 | Índice de pocos KB para datos que llegan ordenados en el tiempo |
| Índice compuesto `(edge_id, observed_at DESC)` | V2 | Historial de una arista sin recorrer la tabla |
| **Índice parcial** de alertas activas | V1 `ix_alert_active_edge` | El ruteo solo consulta las activas |
| Índice trigram en nombres de vías | V1 | Búsqueda difusa para georreferenciar avisos |
| **Vistas materializadas** (`edge_state_latest`, `edge_hourly_profile`) con `REFRESH CONCURRENTLY` cada minuto | V3, `cronjobs.yaml` | Lecturas pesadas precalculadas sin bloquear |
| **Réplicas de lectura** en streaming (1 primaria + 2 réplicas) | `infra/k8s/base/postgres-cluster.yaml` (CloudNativePG), `docker-compose.yml` | Escalar lecturas horizontalmente |
| **Separación lectura/escritura** en el código | `app/infrastructure/persistence/session.py` (`get_db` / `get_read_db`) | `/stats` y analítica van a la réplica |
| **Pool de conexiones PgBouncer** (modo transacción) | Pooler CNPG, `docker-compose.yml` | 2 000 clientes sobre ~50 conexiones reales |
| Alta disponibilidad con *failover* automático | CloudNativePG | La réplica se promueve si cae la primaria |
| **Respaldos** continuos (WAL) + diarios, retención 30 días | `ScheduledBackup`, `database/scripts/backup.sh` | Recuperación a un punto en el tiempo |
| Roles con mínimo privilegio | `V4__roles_y_seguridad.sql` | El rol analítico no lee correos |
| Restricciones `CHECK` y claves foráneas | V1, V2 | Integridad en la propia BD |

## Evolución futura
Si un solo nodo primario no bastara para las escrituras, el siguiente paso es TimescaleDB
(compresión columnar de particiones antiguas) o fragmentar por distrito con Citus, manteniendo el
mismo esquema.

# Criterio 11 · Implementación de caché

Diagrama: `../diagramas/png/cache.png`. Cuatro niveles, del más cercano al usuario al más lejano:

| Nivel | Dónde | TTL | Qué guarda |
|---|---|---|---|
| N1 · Teléfono | react-query (`mobile/src/api/hooks.ts`) | 30 s (stale), 5 min (gc) | Mapa de calor, rutas, avisos |
| N2 · Borde | Cloudflare (`cdn.tf`) | `s-maxage=60` + SWR 30 s | `/heatmap`, `/hotspots` |
| N3 · Balanceador | NGINX `proxy_cache` (`nginx.conf`) | 1 s + `proxy_cache_lock` | Absorbe ráfagas idénticas (evita estampida) |
| N4 · Aplicación | **Redis** cache-aside (`backend/app/infrastructure/cache.py`) | heatmap 60 s, estados de arista 120 s | Estados pronosticados por arista, mapa de calor |
| L1 en proceso | Grafo vial en memoria (`load_graph`) | hasta reinicio | Nodos y aristas (cambian muy poco) |

## Diseño del nivel Redis
- **Cache-aside**: leer → si falla, calcular → guardar con TTL.
- **Claves versionadas** `ayaruta:{espacio}:{versión}:{partes}`. Invalidar un espacio completo es
  `INCR ayaruta:v:{espacio}` (O(1), sin `KEYS *`). Se invalida al crear o validar avisos y al ingerir conteos.
- **Degradación elegante**: si Redis falla, `get_or_set` calcula sin caché y cuenta el error; la API no cae.
- **Política de memoria** `allkeys-lru` y `maxmemory` acotado.
- **Métricas**: `/health/ready` expone `hits`, `misses`, `errors`, `hit_ratio`.
- **HTTP**: `ETag` + `If-None-Match` ⇒ `304` sin cuerpo.
- Redis también guarda los contadores del **límite de tasa** por IP.

## Evidencia
- Pruebas: `test_cache_aside_hit_after_miss` (memoria y Redis simulado), `test_invalidation_by_version`,
  `test_memory_ttl_expires`, `test_cache_degrades_gracefully_when_backend_fails`,
  `test_heatmap_cache_and_etag` (MISS → HIT → 304), `test_alert_closure…` (invalidación al reportar).
- Con Redis real en la prueba de carga, el mapa de calor respondió con p95 de 11,2 ms.

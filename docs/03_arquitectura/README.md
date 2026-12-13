# Criterio 3 · Arquitectura de bajo y alto nivel

## Alto nivel (C4)
| Nivel | Archivo | Contenido |
|---|---|---|
| 1 · Contexto | `../diagramas/png/c4_contexto.png` | AyaRuta, conductor, operador y sistemas externos (visión, SUMO, OSM, LLM) |
| 2 · Contenedores | `../diagramas/png/c4_contenedores.png` | App móvil, CDN/WAF, API, Redis, PostgreSQL, tareas programadas |
| 3 · Componentes | `../diagramas/png/c4_componentes.png` | Routers, middleware, TrafficService, ruteo, BPR, pronóstico, espacial, extractor, caché, ORM |
| Despliegue | `../diagramas/png/despliegue.png` | Cloudflare → Ingress → pods con HPA → PgBouncer → CloudNativePG; EAS para la app |

Estilo: **cliente móvil + API REST sin estado + datos gestionados**, desplegado en Kubernetes detrás de
un CDN. Se eligió un monolito modular (no microservicios) porque un solo equipo lo mantiene; los
módulos están separados por paquetes y podrían extraerse (p. ej. el extractor semántico) si su carga lo exigiera.

## Bajo nivel
`../diagramas/png/componentes.png` y `../diagramas/png/clases.png`. Estructura del código:

```
backend/app/
  main.py                fábrica de la app, middleware (límite de tasa, métricas, GZip, CORS)
  core/                  configuración 12-factor, seguridad (bcrypt, JWT), errores de dominio
  db/session.py          motores y sesiones de escritura/lectura
  models/                ORM SQLAlchemy 2 (users, road_nodes, road_edges, traffic_observations, alerts, favorites, trip_logs)
  schemas/               contrato Pydantic (refleja specs/openapi.yaml)
  services/
    bpr.py               ecuaciones (1), (5), (6)
    routing.py           grafo, A*/Dijkstra, heurísticas admisibles
    spatial.py           H3, Getis-Ord Gi* (4), DBSCAN
    forecast.py          pronóstico 15/30/60, MAE/RMSE/MAPE
    semantic.py          extractor por reglas + LLM (Strategy)
    cache.py             cache-aside con Redis y respaldo en memoria
    traffic.py           servicio de aplicación que orquesta M2–M5
  api/v1/                routers REST
mobile/src/
  api/                   cliente HTTP con reintentos, tipos del contrato, hooks react-query
  auth/                  contexto de sesión con SecureStore
  screens/ components/   pantallas y componentes
  theme/tokens.ts        sistema de diseño
```

## Tecnologías y justificación
| Capa | Tecnología | Por qué |
|---|---|---|
| Móvil | React Native 0.88 + Expo SDK 58 + TypeScript | Una base para Android/iOS, OTA updates, ecosistema de mapas |
| API | Python 3.12 + FastAPI | El dominio (h3, NumPy, OSMnx, XGBoost) es Python; OpenAPI nativo |
| BD | PostgreSQL 16 | Particionamiento declarativo, vistas materializadas, réplicas en streaming |
| Caché | Redis 7 | Latencia sub-ms, TTL, contadores atómicos para límites de tasa |
| Borde | Cloudflare | DNS, TLS, CDN, WAF y HTTP/3 en un solo proveedor |
| Orquestación | Kubernetes + CloudNativePG | HPA, rolling updates, BD en alta disponibilidad |

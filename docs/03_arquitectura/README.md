# Criterio 3 · Arquitectura de bajo y alto nivel

## Alto nivel (C4)
| Nivel | Archivo | Contenido |
|---|---|---|
| 1 · Contexto | `../diagramas/png/c4_contexto.png` | AyaRuta, conductor, operador y sistemas externos (visión, SUMO, OSM, LLM) |
| 2 · Contenedores | `../diagramas/png/c4_contenedores.png` | App móvil, CDN/WAF, API, Redis, PostgreSQL, tareas programadas |
| 3 · Componentes | `../diagramas/png/c4_componentes.png` | Routers, casos de uso, puertos, dominio (ruteo, BPR, pronóstico, espacial, extractor) y adaptadores (repositorios, caché, seguridad, LLM) |
| Despliegue | `../diagramas/png/despliegue.png` | Cloudflare → Ingress → pods con HPA → PgBouncer → CloudNativePG; EAS para la app |

Estilo: **cliente móvil + API REST sin estado + datos gestionados**, desplegado en Kubernetes detrás de
un CDN. Se eligió un monolito modular (no microservicios) porque un solo equipo lo mantiene; los
módulos están separados por paquetes y podrían extraerse (p. ej. el extractor semántico) si su carga lo exigiera.

## Bajo nivel: arquitectura limpia
`../diagramas/png/componentes.png` y `../diagramas/png/clases.png`. El backend sigue la **arquitectura
limpia** (Martin, 2017): cuatro capas concéntricas en las que las dependencias solo apuntan hacia adentro.
La regla se verifica automáticamente en `backend/tests/unit/test_arquitectura.py`, que falla si una capa
interna importa una externa o un framework.

```
backend/app/
  domain/                      NÚCLEO: sin FastAPI, SQLAlchemy, Redis ni HTTP
    entities.py                User, Favorite, Alert, Observation, TripRecord, roles y estados + reglas de negocio
    errors.py                  errores del dominio (NotFound, Conflict, NoRoute, Unauthorized, Forbidden…)
    traffic/  bpr.py           ecuaciones (1), (5), (6) de la tesis
              routing.py       grafo vial, A*/Dijkstra, heurísticas admisibles
              forecast.py      pronóstico 15/30/60, MAE/RMSE/MAPE (puerto VolumeModel)
              spatial.py       H3, Getis-Ord Gi* (4), DBSCAN
              parameters.py    parámetros del modelo (α, β, λ, umbral de saturación)
    semantic/extraction.py     puerto AlertExtractor + estrategia por reglas y gazetteer
  application/                 CASOS DE USO: orquestan el dominio a través de puertos
    ports.py                   UserRepository, AlertRepository, RoadNetworkRepository, Cache, TokenService…
    edge_states.py             estado pronosticado de cada arista (compartido por ruteo y mapa de calor)
    use_cases/                 RegisterDriver, Authenticate, PlanRoute, BuildHeatmap, FindHotspots,
                               ForecastEdge, ReportAlert, ChangeAlertStatus, IngestObservations, GetTripStats…
  infrastructure/              ADAPTADORES que implementan los puertos
    persistence/               ORM SQLAlchemy 2, sesiones lectura/escritura y repositorios Sql*
    cache.py                   cache-aside con Redis y respaldo en memoria
    security.py                BcryptPasswordHasher, JwtTokenService, SystemClock
    semantic/ollama.py         estrategia LLM local con respaldo por reglas
    seed/                      red vial real del AMA (OSM) y malla de pruebas
    config.py                  configuración 12-factor
  presentation/http/           ENTREGA: FastAPI
    routers/                   auth, traffic, alerts, favorites, ingestion, health (solo llaman casos de uso)
    schemas.py                 contrato Pydantic (refleja specs/openapi.yaml)
    deps.py                    arma cada caso de uso con sus adaptadores (inyección de dependencias)
    errors.py, middleware.py   errores de dominio → HTTP; límite de tasa y métricas
  bootstrap.py                 raíz de composición (Container)
  main.py                      fábrica de la aplicación
```

### Principios SOLID aplicados
| Principio | Dónde se cumple |
|---|---|
| **S** · Responsabilidad única | Un caso de uso por clase (`PlanRoute`, `ReportAlert`, `DeleteFavorite`…); `RouteEvaluator` solo calcula métricas de un recorrido; `EdgeLocator` solo georreferencia avisos; los routers solo traducen HTTP. |
| **O** · Abierto/cerrado | Nuevas estrategias de IA semántica (`AlertExtractor`) o de pronóstico (`VolumeModel`, p. ej. XGBoost) se agregan sin modificar los casos de uso; `build_extractor` elige la estrategia por configuración. |
| **L** · Sustitución de Liskov | `RuleBasedExtractor` y `OllamaExtractor` son intercambiables; `MemoryBackend` y Redis también; las pruebas sustituyen los repositorios por dobles en memoria sin cambiar resultados (`tests/unit/test_use_cases.py`). |
| **I** · Segregación de interfaces | Puertos pequeños y específicos: `PasswordHasher`, `TokenService`, `Clock`, un repositorio por agregado; ningún caso de uso depende de métodos que no usa. |
| **D** · Inversión de dependencias | Los casos de uso dependen de `application/ports.py`, no de SQLAlchemy, Redis o JWT; `bootstrap.Container` y `presentation/http/deps.py` inyectan las implementaciones concretas. |

Decisión registrada en [`ADR-001`](adr/ADR-001-arquitectura-limpia.md).

### App móvil
```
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

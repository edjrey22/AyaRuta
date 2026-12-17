# Criterio 8 · Escalabilidad del frontend y backend

## Backend
| Técnica | Dónde | Efecto |
|---|---|---|
| API **sin estado** (JWT, caché y datos fuera del proceso) | `backend/app` | Cualquier réplica atiende cualquier petición |
| Varios workers por contenedor | `backend/Dockerfile` (`--workers 2`) | Usa todos los núcleos del pod |
| **Escalado horizontal automático** 3 → 20 pods por CPU/memoria | `infra/k8s/base/api-hpa.yaml` | Sube 100 % cada 30 s, baja de a 2 pods tras 5 min |
| Balanceo `least_conn` y reintento en otra réplica | `infra/nginx/nginx.conf` | Reparte carga desigual |
| Rolling update `maxUnavailable: 0` + PDB `minAvailable: 2` | `api-deployment.yaml`, `api-pdb.yaml` | Despliegues y mantenimientos sin caída |
| Reparto entre zonas (`topologySpreadConstraints`) | `api-deployment.yaml` | Tolera la caída de una zona |
| Grafo en memoria por réplica (L1) + Redis (L2) | `infrastructure/persistence/repositories.py` + `application/edge_states.py` | El cálculo de ruta tarda ≈ 2 ms |
| Límite de tasa por IP (API, NGINX y Cloudflare) | `main.py`, `nginx.conf`, `cdn.tf` | Protege ante abuso y picos |
| GZip / Brotli | `main.py`, Cloudflare | El mapa de calor viaja comprimido |
| Sondas `ready`/`live`/`startup` | `api-deployment.yaml` | Solo recibe tráfico un pod listo |
| Métricas Prometheus + alertas de SLO | `/metrics`, `infra/monitoring/` | Decidir el escalado con datos |

### Evidencia
- 100 usuarios concurrentes sobre **un solo host con 4 workers**: 119 peticiones/s, p95 13,8 ms, 0 % errores.
- 500 usuarios en pico sobre ese mismo host: p95 1,47 s y 0,14 % de errores. Esto supera el umbral
  de 800 ms y justifica el HPA: con la regla del 60 % de CPU, el clúster añadiría réplicas en
  ≈ 30 s. La capacidad estimada es lineal (≈ 120–150 peticiones/s por réplica de 1 CPU en esta carga).

## Frontend (app móvil)
| Técnica | Dónde | Efecto |
|---|---|---|
| Caché de consultas en el teléfono (react-query: `staleTime`, `gcTime`) | `mobile/src/api/hooks.ts` | Menos peticiones; datos inmediatos al volver a una pestaña |
| Invalidación dirigida tras reportar un aviso | `useReportAlert` | Solo se recarga lo afectado |
| Refresco del mapa alineado al TTL del servidor (60 s) | `HEATMAP_REFRESH_MS` | No pide más rápido de lo que cambia el dato |
| Reintentos con espera exponencial solo en GET | `api/client.ts` | Tolera redes móviles inestables sin duplicar escrituras |
| Polígonos memoizados (`useMemo`) | `MapScreen.tsx` | Evita re-renderizar cientos de hexágonos |
| Tamaño de respuesta acotado (`limit`, resolución H3 parametrizable) | API | Menos datos en zonas con mala señal |
| Distribución por CDN de tiendas + **actualizaciones OTA con EAS Update** | `mobile-release.yml` | Corregir la app sin pasar por la tienda; canales staging/production |
| Configuración por entorno (`EXPO_PUBLIC_API_URL` en `eas.json`) | `eas.json` | El mismo binario apunta a staging o producción |
| **Navegación 3D calculada en el teléfono** (maniobras, progreso, ETA restante) | `mobile/src/navigation3d/domain/` | Navegar no genera peticiones; el backend solo se llama al recalcular |
| Mapa 3D con teselas vectoriales estáticas y motor por URL configurable | `EXPO_PUBLIC_TILES_URL`, `EXPO_PUBLIC_MAPLIBRE_JS` | Se sirven desde CDN con caché larga; el dibujo usa la GPU del teléfono |
| Estilo propio mínimo (fondo, vías y edificios) y capas actualizadas con `setData` | `navigation3d/map/mapStyle.ts`, `mapHtml.ts` | Menos datos y menos trabajo de GPU; el mapa no se recrea al cambiar de tema |
| Módulo autocontenido (dominio puro, puente tipado, UI) | `mobile/src/navigation3d/` | Crece sin tocar el resto de la app y el dominio se prueba sin dispositivo |
| Vehículos como datos (SVG en código) y animaciones con el controlador nativo | `mobile/src/vehicles/` | Un vehículo nuevo es una entrada en `VEHICLES`; sin imágenes que descargar y sin trabajo de diseño por cuadro |

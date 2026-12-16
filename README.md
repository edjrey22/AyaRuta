# AyaRuta · Sistema inteligente de rutas vehiculares para Ayacucho

Aplicativo móvil y API que recomiendan rutas que evitan la congestión en el Área Metropolitana de
Ayacucho, usando mapas de calor (H3 + Getis-Ord Gi* + DBSCAN), IA semántica para avisos en texto,
pronóstico del tiempo de viaje y ruteo dinámico con la función BPR.
Implementa el proyecto de tesis *"Sistema inteligente de rutas vehiculares para la evasión de tráfico
mediante mapas de calor e IA semántica en el Área Metropolitana de Ayacucho, 2027"* (UNSCH).

## Mapa de la rúbrica → carpetas
| N° | Criterio | Dónde revisarlo |
|---|---|---|
| 1 | Identificación del problema y requerimientos | `docs/01_problema_requerimientos/` |
| 2 | Análisis y diseño del sistema | `docs/02_analisis_diseno/`, `docs/diagramas/` |
| 3 | Arquitectura de bajo y alto nivel (C4) | `docs/03_arquitectura/` |
| 4 | Desarrollo basado en SDD | `specs/`, `docs/04_desarrollo_sdd/` |
| 5 | Pruebas unitarias e integración | `backend/tests/unit`, `backend/tests/integration`, `mobile/__tests__`, `docs/05_…` |
| 6 | Pruebas End to End | `backend/tests/e2e`, `mobile/e2e/maestro`, `docs/06_pruebas_e2e/` |
| 7 | Interfaz y experiencia de usuario | `mobile/src`, `prototipo_expo_go/` (prototipo 3D «Ruta» en Expo Go), `docs/07_ui_ux/mockups/` |
| 8 | Escalabilidad del frontend y backend | `infra/k8s`, `infra/nginx`, `docs/08_…` |
| 9 | Escalabilidad de base de datos | `database/`, `infra/k8s/base/postgres-cluster.yaml`, `docs/09_…` |
| 10 | Dominio / subdominio DNS y CDN | `infra/terraform/cloudflare/`, `docs/10_dns_cdn/` |
| 11 | Implementación de caché | `backend/app/infrastructure/cache.py`, `docs/11_cache/` |
| 12 | CI/CD | `.github/workflows/`, `docs/12_ci_cd/` |
| 13 | Pruebas de carga k6 | `tests/load/k6/`, `docs/13_pruebas_carga_k6/` |
| 14 | Código fuente y BD en GitHub | este repositorio, `docs/14_github/` |
| 15 | Informe final | `docs/15_informe_final/Informe_Final_AyaRuta.docx` |
| 16 | Presentación y dominio del tema | `docs/16_presentacion/` |

## Estructura
```
backend/     API FastAPI (Python 3.12): ruteo, mapas de calor, IA semántica, pronóstico, caché
mobile/      App React Native + Expo 58 (TypeScript)
prototipo_expo_go/  Ruta: prototipo 3D ejecutable en Expo Go con datos abiertos de OSM y Open-Meteo (logo en docs/logo)
database/    Migraciones PostgreSQL versionadas, semillas y scripts
infra/       Docker Compose, NGINX, Kubernetes (HPA, CloudNativePG), Terraform Cloudflare, monitoreo
specs/       Especificaciones SDD y contrato OpenAPI
tests/load/  Pruebas de carga k6 y resultados
docs/        Documentación por criterio, diagramas UML/C4, resultados e informe
```

Los conjuntos de datos no están en este repositorio: están en la carpeta hermana `../datos/`
(`crudos/` tal como se descargaron y `limpios/` ya preparados para Ayacucho; ver `../datos/README.md`).

## Arranque rápido
```bash
# Todo el backend con un comando
docker compose -f infra/docker/docker-compose.yml up --build      # http://localhost:8080/docs

# Backend en modo desarrollo (SQLite + caché en memoria)
cd backend && python -m venv .venv && . .venv/bin/activate
pip install -r requirements-dev.txt && uvicorn app.main:app --reload

# App móvil
cd mobile && npm ci && EXPO_PUBLIC_API_URL=http://<tu-IP>:8000 npx expo start
```

## Estado verificado (13/12/2026)
- Backend: 97 pruebas unitarias y de integración pasan, cobertura 98 %; E2E de API contra
  PostgreSQL 16 + Redis 7 reales pasa.
- App móvil: 39 pruebas pasan, cobertura 95 %; `tsc` sin errores.
- Migraciones aplicadas en PostgreSQL 16.
- k6: 100 usuarios concurrentes con p95 de 13,8 ms y 0 % de errores.

Usuarios de demostración: se crea `operador@ayaruta.pe` con las semillas; los conductores se registran desde la app.

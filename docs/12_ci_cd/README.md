# Criterio 12 · CI/CD

GitHub Actions en `.github/workflows/`. Diagrama: `../diagramas/png/pipeline.png`.

| Workflow | Disparador | Etapas |
|---|---|---|
| `ci.yml` | push y PR | Backend (ruff + pytest unit/integración, cobertura ≥ 85 %) · Contrato SDD (redocly lint) · Móvil (tsc + jest, cobertura ≥ 70 %) · E2E API con PostgreSQL y Redis como servicios + migraciones + k6 humo · Build Docker con caché + escaneo Trivy |
| `cd.yml` | push a `main` | Publicar imagen en GHCR (tag = SHA) → desplegar en **staging** con kustomize → k6 humo contra staging → **aprobación manual** (environment `production`) → rolling update en producción con **rollback automático** → purga del CDN |
| `mobile-release.yml` | etiqueta `v*` / cambios en `mobile/` | EAS Build Android/iOS y envío a tiendas; en `main`, EAS Update OTA |
| `k6-nightly.yml` | 02:00 hora de Ayacucho | Prueba de carga contra staging, resultado como artefacto |
| `dependabot.yml` | semanal | Actualiza dependencias pip, npm, Actions y Docker |

## Secretos requeridos en GitHub
`KUBECONFIG_STAGING`, `KUBECONFIG_PROD`, `CF_ZONE_ID`, `CF_API_TOKEN`, `EXPO_TOKEN`
(Settings → Secrets and variables → Actions). El entorno `production` debe tener revisores obligatorios.

## Estrategia de ramas
`main` (producción, protegida, requiere CI verde y revisión) · `develop` (integración) · ramas
`feature/NNN-nombre` ligadas a la spec `specs/NNN-*`.

# Criterio 6 · Pruebas End to End

Se definieron dos niveles de E2E:

## 1. E2E de API contra un servidor real (ejecutado)
`backend/tests/e2e/test_journey_e2e.py` recorre el viaje completo de un conductor contra la API
levantada con **Uvicorn (4 workers) + PostgreSQL 16 + Redis 7 reales**:
salud → registro → login → mapa de calor → puntos críticos → ruta → reporte de cierre sobre la
primera vía → recálculo que ya no usa esa vía → favorito.

Resultado: **1/1 pasa** (`evidencias/e2e_api_pytest.txt`). En CI corre en el job `e2e-api` con
servicios PostgreSQL y Redis.

Durante su construcción esta prueba detectó dos defectos reales que las pruebas unitarias no veían:
los horarios de los avisos se interpretaban en UTC en lugar de la hora de Lima, y SQLite perdía la
zona horaria al guardar. Ambos se corrigieron (horas en `America/Lima`, persistencia en UTC).

## 2. E2E de la app móvil con Maestro (definido)
`mobile/e2e/maestro/`:
| Flujo | Qué verifica |
|---|---|
| `01_registro_login.yaml` | Registro con correo aleatorio y llegada al mapa |
| `02_planificar_ruta.yaml` | Elegir origen/destino, ver ETA y ahorro, comparar con ruta habitual |
| `03_reportar_aviso.yaml` | Reportar un pasacalle con plantilla rápida y ver la confirmación |
| `04_perfil_logout.yaml` | Indicadores personales y cierre de sesión |

Los elementos usan `testID` estables. Ejecutar con un emulador Android o simulador iOS:
```bash
cd mobile && npx expo run:android   # o eas build --profile development
maestro test e2e/maestro
```
Estos flujos no se ejecutaron en este entorno porque no dispone de emulador; quedan listos para
correr en una máquina con Android Studio o en Maestro Cloud.

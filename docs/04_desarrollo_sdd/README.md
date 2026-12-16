# Criterio 4 · Desarrollo basado en SDD (Spec-Driven Development)

En SDD la especificación precede al código y lo gobierna. En AyaRuta se aplicó así:

1. **Constitución** (`specs/constitution.md`): siete principios no negociables (primero la spec,
   fidelidad a las ecuaciones de la tesis, cobertura mínima, API sin estado, degradación elegante,
   datos abiertos, legibilidad al volante).
2. **Especificación funcional** por funcionalidad (`specs/NNN-*/spec.md`): historias de usuario y
   criterios de aceptación en Gherkin, trazados a los objetivos específicos de la tesis.
3. **Contrato de API** (`specs/openapi.yaml`, OpenAPI 3.1) escrito antes de los routers.
4. **Plan técnico** (`plan.md`) y **tareas** (`tasks.md`), cada tarea enlazada a su prueba.
5. **Verificación automática del contrato**:
   - `backend/tests/integration/test_contract.py` falla si una operación de `openapi.yaml` no está
     implementada o no devuelve el código 2xx especificado.
   - El job `contrato` de CI ejecuta `redocly lint` sobre la especificación.
   - Los tipos de la app (`mobile/src/api/types.ts`) se derivan del mismo contrato.
6. **Pruebas que nombran criterios**: p. ej. el escenario "la ruta dinámica nunca es más lenta que la
   estática" es la prueba `test_dynamic_route_is_not_slower_than_static`.

| Funcionalidad | Spec | Pruebas que la verifican |
|---|---|---|
| 001 Ruteo dinámico | `specs/001-ruteo-dinamico/` | `test_routing.py`, `test_bpr.py`, `test_api.py::test_dynamic_route…`, k6 |
| 002 Mapa de calor | `specs/002-mapa-de-calor/` | `test_spatial.py`, `test_api.py::test_heatmap_cache_and_etag` |
| 003 Avisos IA | `specs/003-avisos-ia-semantica/` | `test_semantic.py`, `test_api.py::test_low_confidence…` |
| 004 Cuentas y favoritos | `specs/004-cuentas-y-favoritos/` | `test_api.py::test_register…`, `test_favorites_are_private…`, `LoginScreen.test.tsx` |
| 005 Ingesta e indicadores | `specs/005-ingesta-e-indicadores/` | `test_api.py::test_observation_ingest…`, `test_route_logs_trip_and_stats` |

La matriz completa (requisito → historia → spec → tareas → pruebas) está en
[`specs/TRAZABILIDAD.md`](../../specs/TRAZABILIDAD.md). La genera y comprueba
`specs/tools/verificar_trazabilidad.py`, que corre en el job `contrato` de CI y falla si una spec nombra
una prueba inexistente, si un requisito RF del contrato OpenAPI no tiene spec o si queda una tarea sin cerrar.

**Ejemplo del ciclo SDD aplicado:** al completar la spec 004 se detectó que el criterio «un conductor
solo ve y borra sus propios favoritos» no tenía prueba; se escribió
`test_favorites_are_private_to_their_owner` antes de dar la tarea T5 por cerrada.

La plantilla de PR (`.github/pull_request_template.md`) exige marcar que la spec se actualizó antes del código.

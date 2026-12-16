# Especificaciones (Spec-Driven Development)

En AyaRuta la **especificación es la fuente de verdad**: cada funcionalidad se describe primero aquí,
luego se planifica, se divide en tareas y recién entonces se programa. Las pruebas automatizadas
verifican que el código cumpla lo especificado.

```
constitution.md            Principios no negociables del proyecto
TRAZABILIDAD.md            Matriz requisito → spec → prueba (generada y verificada en CI)
tools/                     verificar_trazabilidad.py
openapi.yaml               Contrato de la API (lo valida CI y lo prueba tests/integration/test_contract.py)
NNN-funcionalidad/
  spec.md                  QUÉ y POR QUÉ: historias de usuario y criterios de aceptación (Gherkin)
  plan.md                  CÓMO: decisiones técnicas, modelo de datos, endpoints afectados
  tasks.md                 Tareas ordenadas y trazadas a pruebas
```

Flujo: `spec.md` → revisión → `plan.md` → `openapi.yaml` → `tasks.md` → pruebas en rojo → código → pruebas en verde.

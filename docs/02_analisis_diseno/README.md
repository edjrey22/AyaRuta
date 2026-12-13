# Criterio 2 · Análisis y diseño del sistema

Los diagramas están en `docs/diagramas/png/` (fuentes PlantUML editables en `docs/diagramas/fuente/`;
regenerar con `java -jar plantuml.jar -tpng -o ../png docs/diagramas/fuente/*.puml`).

| Diagrama | Archivo | Qué muestra |
|---|---|---|
| Casos de uso | `casos_de_uso.png` | 13 casos de uso, 5 actores, relaciones include/extend |
| Secuencia: calcular ruta | `secuencia_ruta.png` | CDN → API → caché/BD → A* → registro de viaje |
| Secuencia: reportar aviso | `secuencia_aviso.png` | Extractor por reglas/LLM, georreferencia, invalidación |
| Secuencia: ingesta y mapa de calor | `secuencia_ingesta.png` | Conteos → partición → Gi* → CDN |
| Secuencia: autenticación | `secuencia_auth.png` | Registro, bcrypt, JWT, SecureStore |
| Actividades: calcular ruta | `actividades_ruta.png` | Carriles conductor/sistema, rutas en paralelo |
| Actividades: procesar aviso | `actividades_aviso.png` | Pipeline semántico y decisión activa/pendiente |
| Clases | `clases.png` | Entidades, servicios, Strategy (extractor) y modelo de volumen |
| Estados | `estados.png` | Ciclo de vida del aviso |
| Entidad-relación | `er.png` | Esquema PostgreSQL con la tabla particionada |

## Decisiones de diseño
- **Arquitectura en capas** en la API: routers (presentación) → servicios (aplicación) → funciones puras
  de dominio (BPR, A*, Gi*, DBSCAN) → ORM (persistencia). Las funciones de dominio no conocen HTTP ni
  la BD, por eso se prueban de forma aislada.
- **Patrón Strategy** para la IA semántica (`AlertExtractor`) y el modelo de pronóstico (`VolumeModel`):
  el modelo XGBoost de la tesis puede sustituir al modelo base sin tocar el resto.
- **Cache-aside con claves versionadas**: invalidar todo un espacio es un `INCR` (O(1)).
- **Separación lectura/escritura**: `get_db` (primaria) y `get_read_db` (réplica).
- **Diseño de la app**: navegación por pestañas (Mapa, Avisos, Perfil); el mapa y la planificación
  comparten pantalla para reducir pasos al volante.

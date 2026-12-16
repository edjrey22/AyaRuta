# Criterio 14 · Código fuente y base de datos en GitHub

La carpeta `Final_Software/` es un repositorio git listo para publicarse (rama `main`, con un
commit inicial). Contiene código, base de datos versionada, infraestructura, pruebas y documentación.

## Publicarlo
```bash
cd Final_Software
# crear el repositorio vacío "ayaruta" en GitHub (sin README) y luego:
git remote add origin https://github.com/edjrey22/ayaruta.git
git push -u origin main
```
Después: proteger `main` (Settings → Branches: exigir CI verde y una revisión), crear los entornos
`staging` y `production` (este con revisores) y cargar los secretos listados en el criterio 12.

## Qué incluye sobre la base de datos
| Ruta | Contenido |
|---|---|
| `database/migrations/V1…V4` | DDL versionado: esquema, particionamiento, vistas, roles |
| `database/seeds/` | Datos de demostración |
| `database/scripts/migrar.sh` | Aplica migraciones de forma idempotente con tabla `schema_version` |
| `database/scripts/backup.sh` | Respaldo comprimido |
| `backend/app/infrastructure/seed/ayacucho.py` | Red vial de demostración y observaciones sintéticas |
| `backend/scripts/importar_osm.py` | Importa la red vial real de los 5 distritos desde OpenStreetMap |

## Buenas prácticas incluidas
`.gitignore` (sin `node_modules`, `.env`, llaves de firma), `.env.example` sin secretos reales,
`LICENSE` (MIT), plantilla de PR, Dependabot, README con instrucciones de arranque.

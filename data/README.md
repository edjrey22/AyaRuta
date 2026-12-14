# Datos abiertos del proyecto (Tabla 4 de la tesis)

Coloca cada descarga en su carpeta de `data/raw/`, con el nombre indicado. Los archivos pesados no se suben a git
(ver `.gitignore`); solo se versionan esta guía y las carpetas vacías.

| Carpeta | Archivo esperado | Fuente y enlace | Licencia | Módulo |
|---|---|---|---|---|
| `osm/` | `peru-latest.osm.pbf` | Geofabrik, extracto de OpenStreetMap del Perú: https://download.geofabrik.de/south-america/peru-latest.osm.pbf | ODbL 1.0 | M2–M5, prototipo |
| `open_meteo/` | `lluvia_ayacucho.csv` | Open-Meteo, histórico horario (ver enlace en la guía) | CC BY 4.0 | M4 |
| `inei/` | `censo_2025_resultados.pdf` | INEI, Censos Nacionales 2025: https://sistemas.inei.gob.pe/dir-segmentacion-ci/postcensal/prod/adjuntos/publicaciones/Presentacion_resultados.pdf | Datos públicos | M5 (demanda) |
| `visdrone/` | carpetas `VisDrone2019-DET-*` y `VisDrone2019-MOT-*` descomprimidas | https://github.com/VisDrone/VisDrone-Dataset | Investigación | M1 |
| `bmd45/` | repositorio clonado | https://huggingface.co/datasets/iisc-aim/BMD-45 | CC BY 4.0 | M1 |
| `tuktuk/` | repositorio clonado | https://huggingface.co/datasets/shravya11/tuk-tuk-detection | CC BY 4.0 | M1 |
| `largest/` | archivos del conjunto (p. ej. `ca_his_raw_2019.h5`) | https://www.kaggle.com/datasets/liuxu77/largest | CC BY-NC 4.0 | M4 |
| `incidentes_panama/` | archivo del conjunto (CSV/XLSX) | https://data.mendeley.com/datasets/tmwrd45m7x/2 | CC BY 4.0 | M4 |

COCO no se descarga: Ultralytics trae los pesos preentrenados de YOLO11. Los feriados salen de la librería
`holidays` (`pip install holidays`). El tráfico por arista (flujo, ocupación, velocidad) no se descarga:
lo genera la simulación SUMO a partir de OSM y del censo.

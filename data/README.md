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
| `onsv_lima/` | Excel del ONSV (siniestros, vehículos, personas) | Observatorio Nacional de Seguridad Vial (MTC): https://www.onsv.gob.pe/datosabiertos | Datos abiertos del Estado | M4 (gravedad y horas de riesgo) |
| `incidentes_panama/` | archivo del conjunto (CSV/XLSX) | https://data.mendeley.com/datasets/tmwrd45m7x/2 | CC BY 4.0 | M4 |

COCO no se descarga: Ultralytics trae los pesos preentrenados de YOLO11. Los feriados salen de la librería
`holidays` (`pip install holidays`). El tráfico por arista (flujo, ocupación, velocidad) no se descarga:
lo genera la simulación SUMO a partir de OSM y del censo.

## Estado (15/12/2026)

- `open_meteo/lluvia_ayacucho.csv`: recibido. Lluvia y temperatura horarias del 01/01/2024 al 13/12/2026
  (25 872 horas), celda de Open-Meteo en −13,11; −74,26 (2748 m).
- `osm/`: extracto de OpenStreetMap de Ayacucho ya descargado (versión OSM del 07/11/2026, vía la distribución
  de Overture Maps): vías, intersecciones, semáforos e infraestructura, uso de suelo y edificios (comprimido).
  No hace falta el `peru-latest.osm.pbf`.
- `inei/`: el PDF citado en la tesis ya no existe en el sitio del INEI (error 404) y el INEI aún no publica
  cuadros distritales de los Censos 2025. Se guardaron las fuentes oficiales vigentes en gob.pe:
  `censo2017_resultados_definitivos_tomo1.pdf` y `censo2017_cuadros_tomo1.xlsx` (Censo 2017, tomo I),
  `proyecciones_poblacion_distrito_2018_2022.pdf/.xlsx` y `huamanga_poblacion_distrital_2018_2022.csv`
  (16 distritos de Huamanga; 324 901 habitantes en 2022). Fuente:
  https://www.gob.pe/institucion/inei/informes-publicaciones/3464927 y
  https://www.gob.pe/institucion/inei/informes-publicaciones/4227182
- `tuktuk/`: completo. `tuk-tuk-detection.tar.part-00` a `-02` (7 399 archivos, 990 MB).
- `visdrone/`: VisDrone2019-DET completo (réplica de Ultralytics en GitHub, porque los enlaces de Google Drive
  del README oficial superan su cuota): `VisDrone2019-DET-val.zip` (548 imágenes), `VisDrone2019-DET-test-dev.zip`
  (1 610) y `VisDrone2019-DET-train.zip.part-00` a `-03` (6 471 imágenes, 1,55 GB). VisDrone-MOT no se
  guardó: solo está en Google Drive (cuota agotada) y su peso (más de 9 GB) no cabe en la carpeta del proyecto.
- `bmd45/`: el conjunto completo pesa 153 GB y la carpeta del proyecto admite unos 16 GB en total. Se guardó
  `BMD-45-Val-muestra/`: 300 imágenes de validación (al menos 20 por cada una de las 13 clases, semilla 42) con
  sus 3 875 cajas en `_annotations.coco.json`, más las anotaciones completas de las 10 194 imágenes de
  validación (`_annotations_completo.coco.json`, `metadata_completo.jsonl`) y `vista_previa.jpg`.
  El conjunto completo se descarga en el equipo de entrenamiento con
  `huggingface-cli download iisc-aim/BMD-45 --repo-type dataset --local-dir data/raw/bmd45/completo`.
- `largest/`: el conjunto completo (36,8 GB: `ca_his_raw_2017.h5` a `ca_his_raw_2021.h5`, `ca_meta.csv`,
  `ca_rn_adj.npy`) está en la PC del autor, en `C:\Users\edjor\Downloads\archive`. Aquí se guarda el
  subconjunto estándar SD de LargeST: `largest_sd_2019.npz` con `flujo` (105 120 intervalos de 5 min × 716
  sensores del condado de San Diego, 2019, float32; 2,16 % de valores faltantes) y `tiempo` (marcas en ns, UTC),
  más `sd_meta.csv` (los 716 sensores) y `ca_meta.csv` (los 8 600 sensores de California).
- `incidentes_panama/`: Mendeley bloquea las descargas automáticas; se baja con "Download All" en el navegador.

- `onsv_lima/`: recibido del usuario (el sitio del ONSV no acepta conexiones desde fuera del Perú). Base de
  siniestros fatales 2021-2025 (preliminar): 9 106 siniestros en todo el país, cada uno con fecha, hora, clase,
  fallecidos, lesionados, distrito, coordenadas, clima, tipo de vía y causa; más las bases de vehículos (12 667)
  y personas (25 412) y el resumen anual 2008-2025. Recortes en CSV:
  `siniestros_fatales_lima_callao_2021-2025.csv` (1 756) y `siniestros_fatales_huamanga_2021-2025.csv` (99),
  todos con coordenadas.

Para unir los archivos partidos: `cat nombre.part-* > nombre` (zip) o `cat nombre.tar.part-* | tar -xf -` (tar).

# 006 · Plan técnico

- **Fuente:** `datos/limpios/osm/ama_vias.geojson` (5768 vías, OSM vía Overture Maps, ODbL 1.0) e
  `ama_intersecciones.geojson` (5809 conectores); semáforos de `ama_infraestructura.geojson`.
- **Construcción (fuera de línea):** `backend/scripts/construir_red_ama.py` corta cada LineString en los
  vértices que coinciden con una intersección o con el extremo de otra vía; calcula la longitud con
  haversine; agrega aristas paralelas quedándose con la más corta (restricción `uq_edge_endpoints`).
  Salida: `backend/app/infrastructure/seed/data/red_ama.json.gz` (artefacto versionado, ~1 MB) con atribución ODbL.
- **Tabla de atributos por clase** (HCM y valores típicos de vías urbanas peruanas):

| Clase OSM | Velocidad libre (km/h) | Capacidad (veh/h) | Carriles |
|---|---|---|---|
| trunk | 50 | 2000 | 2 |
| primary | 45 | 1800 | 2 |
| secondary | 40 | 1400 | 2 |
| tertiary | 30 | 1000 | 1 |
| unclassified | 25 | 700 | 1 |
| residential | 25 | 600 | 1 |
| living_street / service | 15 | 300 | 1 |

- **Distrito:** del `ubigeo` de la vía (050101 Ayacucho, 050104 Carmen Alto, 050110 San Juan Bautista,
  050115 Jesús Nazareno, 050116 Andrés Avelino Cáceres Dorregaray).
- **Carga:** `app/infrastructure/seed/red_ama.py::seed_ama` inserta nodos y aristas por lotes y genera observaciones
  sintéticas de las últimas 6 h con el perfil horario de la tesis, ponderado por la jerarquía vial y la
  cercanía a la Plaza de Armas, hasta que lleguen los conteos reales del módulo de visión o de SUMO.
- **Configuración:** `AYARUTA_SEED_NETWORK` ∈ {`malla`, `ama`}; producción y staging usan `ama`.
- **Componente conexo:** se conserva solo el mayor componente fuertemente conexo, para que toda ruta
  entre nodos de la red exista.

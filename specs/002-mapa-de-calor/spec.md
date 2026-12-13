# 002 · Mapa de calor y puntos de saturación crítica

**Objetivo de tesis:** OE2 — identificar los puntos de saturación crítica con H3, Getis-Ord Gi* y DBSCAN.

## Historias
- **HU-05** Como conductor quiero ver en el mapa qué zonas están congestionadas.
- **HU-06** Como operador quiero conocer los conglomerados críticos estadísticamente significativos.

## Criterios de aceptación
```gherkin
Escenario: mapa de calor
  Cuando pido GET /api/v1/heatmap?res=10
  Entonces cada celda trae h3, congestion (v/c medio), z (Gi*), class y su contorno hexagonal (6 vértices)
  Y las celdas vienen ordenadas de mayor a menor z

Escenario: caché y CDN
  Cuando repito la petición dentro de 60 s
  Entonces X-Cache = HIT
  Y la respuesta trae ETag y Cache-Control con s-maxage=60
  Y con If-None-Match igual al ETag recibo 304

Escenario: puntos críticos
  Cuando pido GET /api/v1/hotspots
  Entonces cada conglomerado tiene mean_z >= 1,645
```
Pruebas: `test_heatmap_cache_and_etag`, `test_hotspots`, `test_gistar_marks_hot_center_and_cold_periphery`, `test_dbscan_two_clusters_and_noise`.

# 002 · Plan técnico
- Congestión por celda = media de v/c de las aristas cuyo punto medio cae en la celda H3 (res. 10 por defecto).
- Gi* con pesos binarios de contigüidad `grid_disk(k=1)`; clasificación bilateral 90/95/99 %.
- DBSCAN con distancia haversine sobre centroides de celdas calientes (`eps_m = 250`, `min_samples = 2`).
- Caché: Redis 60 s + cabeceras HTTP para el CDN (`public, max-age=15, s-maxage=60, stale-while-revalidate=30`).
- App: polígonos con la rampa de cochinilla, refresco cada 60 s con react-query.

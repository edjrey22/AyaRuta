# 001 · Plan técnico

- **Grafo:** `RoadGraph` en memoria por réplica (caché L1), cargado desde `road_nodes`/`road_edges`.
- **Peso dinámico:** `w(e) = t̂(e, t+h) · (1 + λ·s(e)) + d₁(nodo destino)` con t̂ por BPR sobre el
  volumen pronosticado y capacidad efectiva `c·(1 − 0,9·s)`; `s = 1` ⇒ arista intransitable (∞).
- **Algoritmo:** A* con heurística admisible `distancia / v_max`; Dijkstra cuando no hay heurística.
- **Horizonte:** el menor de {15, 30, 60} ≥ `depart_in_min`.
- **Caché:** estados por arista en Redis (`edgestate:v{n}:{h}`, TTL 120 s), invalidados por avisos u observaciones.
- **Registro:** cada cálculo se guarda en `trip_logs` para medir los indicadores de la VD.
- **Endpoint:** `GET /api/v1/routes` (ver `openapi.yaml`).

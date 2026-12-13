-- =====================================================================
-- AyaRuta · V3 · Vistas materializadas para lecturas pesadas
-- Se consultan desde la réplica de lectura; se refrescan cada minuto.
-- =====================================================================

-- Último estado conocido por arista (lo usa el mapa de calor)
CREATE MATERIALIZED VIEW edge_state_latest AS
SELECT DISTINCT ON (o.edge_id)
       o.edge_id, o.observed_at, o.volume_vph,
       o.volume_vph / e.capacity_vph AS vc,
       e.h3_cell
FROM traffic_observations o
JOIN road_edges e ON e.id = o.edge_id
WHERE o.observed_at > now() - INTERVAL '2 hours'
ORDER BY o.edge_id, o.observed_at DESC;
CREATE UNIQUE INDEX ux_edge_state_latest ON edge_state_latest (edge_id);

-- Perfil histórico por arista, día de semana y hora (alimenta el pronóstico)
CREATE MATERIALIZED VIEW edge_hourly_profile AS
SELECT edge_id,
       EXTRACT(ISODOW FROM observed_at AT TIME ZONE 'America/Lima')::int AS dow,
       EXTRACT(HOUR   FROM observed_at AT TIME ZONE 'America/Lima')::int AS hour,
       avg(volume_vph) AS mean_vph, stddev_samp(volume_vph) AS sd_vph, count(*) AS n
FROM traffic_observations
WHERE observed_at > now() - INTERVAL '90 days'
GROUP BY 1, 2, 3;
CREATE UNIQUE INDEX ux_edge_hourly_profile ON edge_hourly_profile (edge_id, dow, hour);

-- Congestión agregada por celda H3 (insumo de Getis-Ord Gi*)
CREATE VIEW h3_congestion AS
SELECT h3_cell, avg(vc) AS congestion, count(*) AS edges
FROM edge_state_latest GROUP BY h3_cell;

-- Indicadores de la variable dependiente por modo de ruteo
CREATE VIEW efficiency_indicators AS
SELECT mode, count(*) AS trips, avg(eta_s) AS mean_eta_s,
       avg(eta_s / NULLIF(free_flow_s, 0)) AS mean_tti,
       avg(eta_s - free_flow_s) AS mean_delay_s, avg(saturated_pct) AS mean_saturated_pct
FROM trip_logs GROUP BY mode;

-- Refresco sin bloquear lecturas (requiere índice único)
CREATE OR REPLACE FUNCTION refresh_traffic_views() RETURNS VOID LANGUAGE sql AS $$
    REFRESH MATERIALIZED VIEW CONCURRENTLY edge_state_latest;
    REFRESH MATERIALIZED VIEW CONCURRENTLY edge_hourly_profile;
$$;

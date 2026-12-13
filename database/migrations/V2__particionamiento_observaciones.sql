-- =====================================================================
-- AyaRuta · V2 · Tabla de hechos particionada por rango de tiempo
-- traffic_observations es la tabla que más crece: ~1 fila por arista y minuto.
-- Con ~6 000 aristas en el Área Metropolitana => ~8,6 M filas/día.
-- Particionar por mes permite: poda de particiones en consultas por fecha,
-- borrado/archivado O(1) (DROP/DETACH PARTITION) e índices pequeños.
-- =====================================================================
CREATE TABLE traffic_observations (
    id          BIGSERIAL,
    edge_id     BIGINT NOT NULL REFERENCES road_edges(id),
    observed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    volume_vph  DOUBLE PRECISION NOT NULL CHECK (volume_vph >= 0),
    speed_kmh   DOUBLE PRECISION,
    source      VARCHAR(20) NOT NULL DEFAULT 'vision' CHECK (source IN ('vision','sumo','manual')),
    PRIMARY KEY (id, observed_at)
) PARTITION BY RANGE (observed_at);

CREATE INDEX ix_obs_edge_time ON traffic_observations (edge_id, observed_at DESC);
-- BRIN: índice diminuto y muy eficaz para datos que llegan ordenados en el tiempo
CREATE INDEX ix_obs_time_brin ON traffic_observations USING brin (observed_at);

-- Partición por defecto (evita fallos de inserción si falta un mes)
CREATE TABLE traffic_observations_default PARTITION OF traffic_observations DEFAULT;

-- Función que crea las particiones mensuales que falten (la invoca pg_cron cada día)
CREATE OR REPLACE FUNCTION ensure_observation_partitions(months_ahead INT DEFAULT 3)
RETURNS VOID LANGUAGE plpgsql AS $$
DECLARE
    m DATE := date_trunc('month', now())::date - INTERVAL '1 month';
    stop DATE := (date_trunc('month', now()) + make_interval(months => months_ahead))::date;
    part TEXT;
BEGIN
    WHILE m <= stop LOOP
        part := format('traffic_observations_%s', to_char(m, 'YYYY_MM'));
        IF to_regclass(part) IS NULL THEN
            EXECUTE format(
              'CREATE TABLE %I PARTITION OF traffic_observations FOR VALUES FROM (%L) TO (%L)',
              part, m, (m + INTERVAL '1 month')::date);
        END IF;
        m := (m + INTERVAL '1 month')::date;
    END LOOP;
END $$;

SELECT ensure_observation_partitions(3);

-- Retención: las particiones con más de 13 meses se separan (y se archivan en almacenamiento frío)
CREATE OR REPLACE FUNCTION detach_old_observation_partitions(keep_months INT DEFAULT 13)
RETURNS INT LANGUAGE plpgsql AS $$
DECLARE r RECORD; n INT := 0;
BEGIN
    FOR r IN
        SELECT c.relname FROM pg_inherits i
        JOIN pg_class c ON c.oid = i.inhrelid
        JOIN pg_class p ON p.oid = i.inhparent
        WHERE p.relname = 'traffic_observations' AND c.relname ~ '_\d{4}_\d{2}$'
          AND to_date(right(c.relname, 7), 'YYYY_MM') < date_trunc('month', now()) - make_interval(months => keep_months)
    LOOP
        EXECUTE format('ALTER TABLE traffic_observations DETACH PARTITION %I', r.relname);
        n := n + 1;
    END LOOP;
    RETURN n;
END $$;

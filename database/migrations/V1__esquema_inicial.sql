-- =====================================================================
-- AyaRuta · V1 · Esquema inicial (PostgreSQL 16)
-- Migraciones versionadas estilo Flyway: V<n>__descripcion.sql
-- =====================================================================
CREATE EXTENSION IF NOT EXISTS pg_trgm;      -- búsqueda difusa de nombres de vías

CREATE TABLE users (
    id            BIGSERIAL PRIMARY KEY,
    email         VARCHAR(160) NOT NULL UNIQUE,
    full_name     VARCHAR(120) NOT NULL,
    password_hash VARCHAR(100) NOT NULL,
    role          VARCHAR(20)  NOT NULL DEFAULT 'conductor'
                  CHECK (role IN ('conductor', 'operador', 'admin')),
    is_active     BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE TABLE road_nodes (
    id             BIGINT PRIMARY KEY,
    osm_id         BIGINT,
    name           VARCHAR(120) NOT NULL DEFAULT '',
    lat            DOUBLE PRECISION NOT NULL CHECK (lat BETWEEN -90 AND 90),
    lon            DOUBLE PRECISION NOT NULL CHECK (lon BETWEEN -180 AND 180),
    has_signal     BOOLEAN NOT NULL DEFAULT FALSE,
    signal_cycle_s DOUBLE PRECISION,
    signal_green_s DOUBLE PRECISION,
    CHECK (signal_green_s IS NULL OR signal_green_s <= signal_cycle_s)
);

CREATE TABLE road_edges (
    id             BIGINT PRIMARY KEY,
    source_id      BIGINT NOT NULL REFERENCES road_nodes(id),
    target_id      BIGINT NOT NULL REFERENCES road_nodes(id),
    name           VARCHAR(120) NOT NULL DEFAULT '',
    length_m       DOUBLE PRECISION NOT NULL CHECK (length_m >= 0),
    free_speed_kmh DOUBLE PRECISION NOT NULL DEFAULT 30 CHECK (free_speed_kmh > 0),
    capacity_vph   DOUBLE PRECISION NOT NULL DEFAULT 800 CHECK (capacity_vph > 0),
    lanes          INTEGER NOT NULL DEFAULT 1,
    h3_cell        VARCHAR(16) NOT NULL,
    district       VARCHAR(60) NOT NULL DEFAULT 'Ayacucho',
    CONSTRAINT uq_edge_endpoints UNIQUE (source_id, target_id)
);
CREATE INDEX ix_road_edges_source ON road_edges (source_id);
CREATE INDEX ix_road_edges_target ON road_edges (target_id);
CREATE INDEX ix_road_edges_h3     ON road_edges (h3_cell);
CREATE INDEX ix_road_edges_name_trgm ON road_edges USING gin (name gin_trgm_ops);

CREATE TABLE alerts (
    id            BIGSERIAL PRIMARY KEY,
    raw_text      TEXT NOT NULL,
    category      VARCHAR(30) NOT NULL
                  CHECK (category IN ('cierre','marcha','obra','evento','accidente','otro')),
    severity      DOUBLE PRECISION NOT NULL CHECK (severity BETWEEN 0 AND 1),
    status        VARCHAR(20) NOT NULL DEFAULT 'activa'
                  CHECK (status IN ('pendiente','activa','expirada','descartada')),
    location_text VARCHAR(160) NOT NULL DEFAULT '',
    edge_id       BIGINT REFERENCES road_edges(id),
    lat           DOUBLE PRECISION,
    lon           DOUBLE PRECISION,
    starts_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    ends_at       TIMESTAMPTZ,
    confidence    DOUBLE PRECISION NOT NULL DEFAULT 0.5,
    source        VARCHAR(30) NOT NULL DEFAULT 'usuario',
    created_by    BIGINT REFERENCES users(id),
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ix_alert_status_time ON alerts (status, starts_at);
-- índice parcial: el ruteo solo consulta alertas activas
CREATE INDEX ix_alert_active_edge ON alerts (edge_id) WHERE status = 'activa';

CREATE TABLE favorites (
    id      BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    label   VARCHAR(60) NOT NULL,
    lat     DOUBLE PRECISION NOT NULL,
    lon     DOUBLE PRECISION NOT NULL
);
CREATE INDEX ix_favorites_user ON favorites (user_id);

CREATE TABLE trip_logs (
    id            BIGSERIAL PRIMARY KEY,
    user_id       BIGINT REFERENCES users(id),
    mode          VARCHAR(10) NOT NULL CHECK (mode IN ('dynamic','static')),
    origin_lat    DOUBLE PRECISION NOT NULL,
    origin_lon    DOUBLE PRECISION NOT NULL,
    dest_lat      DOUBLE PRECISION NOT NULL,
    dest_lon      DOUBLE PRECISION NOT NULL,
    distance_m    DOUBLE PRECISION NOT NULL,
    eta_s         DOUBLE PRECISION NOT NULL,
    free_flow_s   DOUBLE PRECISION NOT NULL,
    saturated_pct DOUBLE PRECISION NOT NULL,
    compute_ms    DOUBLE PRECISION NOT NULL,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ix_trip_logs_mode_time ON trip_logs (mode, created_at);

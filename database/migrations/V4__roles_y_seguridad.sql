-- =====================================================================
-- AyaRuta · V4 · Roles con mínimo privilegio y replicación
-- =====================================================================
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'ayaruta_app') THEN
    CREATE ROLE ayaruta_app LOGIN PASSWORD 'cambiar';      -- API (lectura/escritura)
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'ayaruta_readonly') THEN
    CREATE ROLE ayaruta_readonly LOGIN PASSWORD 'cambiar'; -- analítica / réplicas
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'ayaruta_replicator') THEN
    CREATE ROLE ayaruta_replicator WITH REPLICATION LOGIN PASSWORD 'cambiar';
  END IF;
END $$;

GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO ayaruta_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO ayaruta_app;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO ayaruta_readonly;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO ayaruta_readonly;
REVOKE ALL ON users FROM ayaruta_readonly;  -- datos personales fuera del rol analítico
GRANT SELECT (id, role, created_at) ON users TO ayaruta_readonly;

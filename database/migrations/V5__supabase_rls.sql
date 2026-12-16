-- =====================================================================
-- AyaRuta · V5 · Seguridad a nivel de fila (Supabase)
-- Supabase expone el esquema public por su API REST (PostgREST) con la clave anónima.
-- Activar RLS sin políticas bloquea ese acceso; la API de AyaRuta se conecta como dueña de las
-- tablas y no se ve afectada. En PostgreSQL propio no cambia nada.
-- =====================================================================
DO $$
DECLARE t record;
BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t.tablename);
  END LOOP;
END $$;

#!/usr/bin/env bash
# Aplica las migraciones en orden y registra cada versión aplicada (idempotente).
set -euo pipefail
DB_URL="${DATABASE_URL:-postgresql://ayaruta:ayaruta@localhost:5432/ayaruta}"
DIR="$(cd "$(dirname "$0")/.." && pwd)/migrations"
psql "$DB_URL" -v ON_ERROR_STOP=1 -q -c "CREATE TABLE IF NOT EXISTS schema_version (version TEXT PRIMARY KEY, applied_at TIMESTAMPTZ DEFAULT now())"
for f in $(ls "$DIR"/V*__*.sql | sort -V); do
  v="$(basename "$f" | cut -d_ -f1)"
  if [ -z "$(psql "$DB_URL" -tAc "SELECT 1 FROM schema_version WHERE version='$v'")" ]; then
    echo "→ aplicando $(basename "$f")"
    psql "$DB_URL" -v ON_ERROR_STOP=1 -q -1 -f "$f"
    psql "$DB_URL" -q -c "INSERT INTO schema_version(version) VALUES ('$v')"
  else
    echo "✓ $(basename "$f") ya aplicada"
  fi
done

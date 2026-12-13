#!/usr/bin/env bash
# Respaldo lógico comprimido diario + subida a almacenamiento de objetos (S3/R2).
set -euo pipefail
DB_URL="${DATABASE_URL:?defina DATABASE_URL}"
OUT="ayaruta_$(date +%Y%m%d_%H%M).dump"
pg_dump "$DB_URL" -Fc -Z 9 -f "$OUT"
[ -n "${BACKUP_BUCKET:-}" ] && aws s3 cp "$OUT" "s3://$BACKUP_BUCKET/postgres/$OUT"
echo "respaldo: $OUT"

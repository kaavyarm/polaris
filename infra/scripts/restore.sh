#!/bin/bash
# Restore a PostgreSQL backup produced by backup.sh.
# Usage: DATABASE_URL=... ./restore.sh <backup-file.sql.gz>
# WARNING: This overwrites the target database.
set -euo pipefail

BACKUP_FILE="${1:?Usage: restore.sh <backup-file.sql.gz>}"

if [[ ! -f "${BACKUP_FILE}" ]]; then
    echo "Error: file not found: ${BACKUP_FILE}" >&2
    exit 1
fi

echo "Restoring from: ${BACKUP_FILE}"
echo "Target: ${DATABASE_URL}"
echo ""
echo "WARNING: This will overwrite the current database."
echo "Press Ctrl+C within 5 seconds to abort..."
sleep 5

gunzip -c "${BACKUP_FILE}" | psql "${DATABASE_URL}"
echo "[$(date -u)] Restore complete."

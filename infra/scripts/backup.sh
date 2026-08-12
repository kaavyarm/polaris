#!/bin/bash
# Daily PostgreSQL backup. Run via cron or a scheduled container.
# Required env: DATABASE_URL
# Optional env: BACKUP_DIR (default /backups), RETENTION_DAYS (default 7)
set -euo pipefail

BACKUP_DIR="${BACKUP_DIR:-/backups}"
RETENTION_DAYS="${RETENTION_DAYS:-7}"
TIMESTAMP=$(date -u +"%Y%m%d-%H%M%S")
BACKUP_FILE="${BACKUP_DIR}/polaris-${TIMESTAMP}.sql.gz"

mkdir -p "${BACKUP_DIR}"

echo "[$(date -u)] Starting backup → ${BACKUP_FILE}"
pg_dump "${DATABASE_URL}" | gzip > "${BACKUP_FILE}"
SIZE=$(du -h "${BACKUP_FILE}" | cut -f1)
echo "[$(date -u)] Backup complete: ${SIZE}"

# Prune backups older than retention window
PRUNED=$(find "${BACKUP_DIR}" -name "polaris-*.sql.gz" -mtime "+${RETENTION_DAYS}" -print -delete | wc -l)
echo "[$(date -u)] Pruned ${PRUNED} backup(s) older than ${RETENTION_DAYS} days"

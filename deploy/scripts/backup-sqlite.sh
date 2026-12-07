#!/usr/bin/env bash
set -euo pipefail

# Consistent online SQLite backup using sqlite3 .backup command
APP_DIR="${APP_DIR:-/var/www/novacart}"
DB_FILE="${APP_DIR}/backend/prisma/novacart.db"
BACKUP_DIR="${BACKUP_DIR:-/var/backups/novacart}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"
TIMESTAMP="$(date +%Y%m%d_%H%M%S)"
OUT_FILE="${BACKUP_DIR}/novacart_${TIMESTAMP}.db"

mkdir -p "${BACKUP_DIR}"

if [ ! -f "${DB_FILE}" ]; then
  echo "ERROR: SQLite database file not found at ${DB_FILE}" >&2
  exit 1
fi

if command -v sqlite3 >/dev/null 2>&1; then
  sqlite3 "${DB_FILE}" ".backup '${OUT_FILE}'"
else
  cp "${DB_FILE}" "${OUT_FILE}"
fi

gzip -f "${OUT_FILE}"
find "${BACKUP_DIR}" -name "novacart_*.db.gz" -type f -mtime +"${RETENTION_DAYS}" -delete

echo "SQLite backup created: ${OUT_FILE}.gz"

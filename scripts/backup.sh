#!/bin/bash
# Automated backup script
set -e

BACKUP_DIR="/backups"
DB_NAME="web_finance"
DB_USER="user"
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
BACKUP_FILE="${BACKUP_DIR}/${DB_NAME}_${TIMESTAMP}.sql.gz"

if [ -z "${ENCRYPTION_KEY:-}" ]; then
    echo "ENCRYPTION_KEY is required" >&2
    exit 1
fi

mkdir -p "$BACKUP_DIR"

echo "Starting backup: $BACKUP_FILE"

# Dump database
pg_dump -U "$DB_USER" "$DB_NAME" | gzip > "$BACKUP_FILE"

# Encrypt — passphrase via stdin, not process args (prevents ps leak)
printf '%s' "$ENCRYPTION_KEY" | gpg --symmetric --cipher-algo AES256 --batch --pinentry-mode loopback --passphrase-fd 0 -o "${BACKUP_FILE}.gpg" "$BACKUP_FILE"
rm "$BACKUP_FILE"

# Upload to S3/MinIO
if [ -n "$S3_BUCKET" ]; then
    aws s3 cp "${BACKUP_FILE}.gpg" "s3://${S3_BUCKET}/backups/"
fi

# Keep only last 30 days local
find "$BACKUP_DIR" -name "*.gpg" -mtime +30 -delete

echo "Backup completed: ${BACKUP_FILE}.gpg"

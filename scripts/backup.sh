#!/usr/bin/env bash
# ============================================================
# Cruze – Daily Database Backup Script
#
# Dumps the Supabase PostgreSQL database and uploads to S3.
#
# Required environment variables:
#   SUPABASE_DB_URL   – postgres connection string
#                       e.g. postgres://postgres:<password>@db.<ref>.supabase.co:5432/postgres
#   BACKUP_S3_BUCKET  – S3 bucket name (e.g. cruze-db-backups)
#   AWS_REGION        – AWS region (e.g. us-east-1)
#
# Optional:
#   BACKUP_RETENTION_DAYS – how many days to keep backups (default: 30)
#
# Cron schedule (run daily at 2am UTC):
#   0 2 * * * /home/ubuntu/cruze/scripts/backup.sh >> /var/log/cruze-backup.log 2>&1
# ============================================================

set -euo pipefail

TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
BACKUP_FILE="/tmp/cruze_backup_${TIMESTAMP}.sql.gz"
RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-30}"

log() {
  echo "[$(date -u '+%Y-%m-%d %H:%M:%S UTC')] $*"
}

# ── Validate env vars ──────────────────────────────────────
for var in SUPABASE_DB_URL BACKUP_S3_BUCKET; do
  if [[ -z "${!var:-}" ]]; then
    log "ERROR: Required environment variable $var is not set"
    exit 1
  fi
done

log "Starting Cruze database backup..."

# ── pg_dump ────────────────────────────────────────────────
log "Running pg_dump..."
pg_dump \
  --no-password \
  --format=plain \
  --no-owner \
  --no-acl \
  --schema=public \
  "${SUPABASE_DB_URL}" | gzip -9 > "${BACKUP_FILE}"

BACKUP_SIZE=$(du -h "${BACKUP_FILE}" | cut -f1)
log "Backup created: ${BACKUP_FILE} (${BACKUP_SIZE})"

# ── Upload to S3 ───────────────────────────────────────────
S3_KEY="backups/cruze_backup_${TIMESTAMP}.sql.gz"
log "Uploading to s3://${BACKUP_S3_BUCKET}/${S3_KEY}..."

aws s3 cp "${BACKUP_FILE}" "s3://${BACKUP_S3_BUCKET}/${S3_KEY}" \
  --region "${AWS_REGION:-us-east-1}" \
  --storage-class STANDARD_IA

log "Upload successful: s3://${BACKUP_S3_BUCKET}/${S3_KEY}"

# ── Clean up local file ────────────────────────────────────
rm -f "${BACKUP_FILE}"
log "Local backup file deleted"

# ── Delete old backups from S3 ─────────────────────────────
log "Removing backups older than ${RETENTION_DAYS} days from S3..."

CUTOFF_DATE=$(date -d "${RETENTION_DAYS} days ago" +"%Y-%m-%d" 2>/dev/null || \
              date -v -"${RETENTION_DAYS}"d +"%Y-%m-%d") # macOS fallback

aws s3api list-objects-v2 \
  --bucket "${BACKUP_S3_BUCKET}" \
  --prefix "backups/" \
  --query "Contents[?LastModified<='${CUTOFF_DATE}T00:00:00'].Key" \
  --output text | tr '\t' '\n' | while read -r key; do
    if [[ -n "${key}" ]]; then
      log "Deleting old backup: ${key}"
      aws s3 rm "s3://${BACKUP_S3_BUCKET}/${key}"
    fi
  done

log "Backup process complete ✅"

# ============================================================
# RESTORE STEPS
# ============================================================
# 1. Download backup from S3:
#    aws s3 cp s3://<bucket>/backups/cruze_backup_YYYYMMDD_HHMMSS.sql.gz /tmp/restore.sql.gz
#
# 2. Decompress:
#    gunzip /tmp/restore.sql.gz
#
# 3. Restore to Supabase:
#    psql "$SUPABASE_DB_URL" < /tmp/restore.sql
#
# 4. Verify:
#    psql "$SUPABASE_DB_URL" -c "\dt public.*"
# ============================================================

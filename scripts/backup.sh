#!/bin/bash
#
# backup.sh - PostgreSQL database backup script
# Usage: ./scripts/backup.sh
#
# Creates compressed backups with rotation:
# - Daily backups kept for 7 days
# - Weekly backups (Sunday) kept for 4 weeks
#
# This script is idempotent - safe to run multiple times.

set -euo pipefail

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

log_info() { echo -e "${GREEN}[INFO]${NC} $1"; }
log_warn() { echo -e "${YELLOW}[WARN]${NC} $1"; }
log_error() { echo -e "${RED}[ERROR]${NC} $1"; }

# Configuration
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
ENV_FILE="$APP_DIR/.env.production"
BACKUP_DIR="/opt/backups"
DAILY_DIR="$BACKUP_DIR/daily"
WEEKLY_DIR="$BACKUP_DIR/weekly"
DAILY_KEEP=7
WEEKLY_KEEP=4

# Load environment
if [[ -f "$ENV_FILE" ]]; then
  set -a
  source "$ENV_FILE"
  set +a
fi

# Database configuration
DB_CONTAINER="${DB_CONTAINER:-postgres}"
DB_USER="${POSTGRES_USER:-postgres}"
DB_NAME="${POSTGRES_DB:-production_db}"

# Timestamp
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
DATE=$(date +%Y%m%d)
DAY_OF_WEEK=$(date +%u)  # 1=Monday, 7=Sunday

# Create backup directories
mkdir -p "$DAILY_DIR" "$WEEKLY_DIR"

# Backup filename
BACKUP_FILE="backup_${DB_NAME}_${TIMESTAMP}.sql.gz"
BACKUP_PATH="$DAILY_DIR/$BACKUP_FILE"

log_info "Starting backup: $BACKUP_FILE"

# Check if postgres container is running
if ! docker ps --format '{{.Names}}' | grep -q "^${DB_CONTAINER}$"; then
  # Try to find postgres container by pattern
  DB_CONTAINER=$(docker ps --format '{{.Names}}' | grep -E 'postgres|claudeproj-postgres' | head -1)
  if [[ -z "$DB_CONTAINER" ]]; then
    log_error "PostgreSQL container not found. Is it running?"
    exit 1
  fi
fi

log_info "Using PostgreSQL container: $DB_CONTAINER"

# Create backup
log_info "Creating database dump..."
docker exec "$DB_CONTAINER" pg_dump -U "$DB_USER" -d "$DB_NAME" --clean --if-exists | gzip > "$BACKUP_PATH"

# Check backup
if [[ ! -f "$BACKUP_PATH" ]]; then
  log_error "Backup failed: file not created"
  exit 1
fi

BACKUP_SIZE=$(du -h "$BACKUP_PATH" | cut -f1)
log_info "Backup created: $BACKUP_PATH ($BACKUP_SIZE)"

# Weekly backup (copy on Sunday)
if [[ "$DAY_OF_WEEK" == "7" ]]; then
  WEEKLY_FILE="backup_${DB_NAME}_weekly_$(date +%Y%m%d).sql.gz"
  cp "$BACKUP_PATH" "$WEEKLY_DIR/$WEEKLY_FILE"
  log_info "Weekly backup created: $WEEKLY_FILE"
fi

# Rotation - daily backups
log_info "Rotating daily backups (keeping last $DAILY_KEEP)..."
cd "$DAILY_DIR"
ls -t backup_*.sql.gz 2>/dev/null | tail -n +$((DAILY_KEEP + 1)) | xargs -r rm -f
DAILY_COUNT=$(ls -1 backup_*.sql.gz 2>/dev/null | wc -l)
log_info "Daily backups: $DAILY_COUNT"

# Rotation - weekly backups
log_info "Rotating weekly backups (keeping last $WEEKLY_KEEP)..."
cd "$WEEKLY_DIR"
ls -t backup_*_weekly_*.sql.gz 2>/dev/null | tail -n +$((WEEKLY_KEEP + 1)) | xargs -r rm -f
WEEKLY_COUNT=$(ls -1 backup_*_weekly_*.sql.gz 2>/dev/null | wc -l)
log_info "Weekly backups: $WEEKLY_COUNT"

# Summary
log_info "=========================================="
log_info "Backup completed successfully!"
log_info "=========================================="
echo ""
echo "Daily backups: $DAILY_DIR ($DAILY_COUNT files)"
echo "Weekly backups: $WEEKLY_DIR ($WEEKLY_COUNT files)"
echo ""
echo "To restore: ./scripts/restore.sh $BACKUP_PATH"

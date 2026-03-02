#!/bin/bash
#
# restore.sh - PostgreSQL database restore script
# Usage: ./scripts/restore.sh [BACKUP_FILE]
#
# If no backup file is provided, lists available backups.
#
# WARNING: This will drop and recreate the database!

set -euo pipefail

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

log_info() { echo -e "${GREEN}[INFO]${NC} $1"; }
log_warn() { echo -e "${YELLOW}[WARN]${NC} $1"; }
log_error() { echo -e "${RED}[ERROR]${NC} $1"; }

# Configuration
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
ENV_FILE="$APP_DIR/.env.production"
BACKUP_DIR="/opt/backups"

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

# List available backups
list_backups() {
  echo ""
  echo -e "${BLUE}Available backups:${NC}"
  echo ""

  echo "Daily backups:"
  if [[ -d "$BACKUP_DIR/daily" ]]; then
    ls -lth "$BACKUP_DIR/daily"/*.sql.gz 2>/dev/null | head -10 || echo "  No daily backups"
  else
    echo "  Directory not found: $BACKUP_DIR/daily"
  fi

  echo ""
  echo "Weekly backups:"
  if [[ -d "$BACKUP_DIR/weekly" ]]; then
    ls -lth "$BACKUP_DIR/weekly"/*.sql.gz 2>/dev/null | head -10 || echo "  No weekly backups"
  else
    echo "  Directory not found: $BACKUP_DIR/weekly"
  fi
  echo ""
}

# If no argument, list backups and exit
if [[ $# -eq 0 ]]; then
  list_backups
  echo "Usage: $0 <backup_file>"
  echo "Example: $0 $BACKUP_DIR/daily/backup_production_db_20240101_120000.sql.gz"
  exit 0
fi

BACKUP_FILE="$1"

# Check if backup file exists
if [[ ! -f "$BACKUP_FILE" ]]; then
  log_error "Backup file not found: $BACKUP_FILE"
  list_backups
  exit 1
fi

# Check if postgres container is running
if ! docker ps --format '{{.Names}}' | grep -q "^${DB_CONTAINER}$"; then
  DB_CONTAINER=$(docker ps --format '{{.Names}}' | grep -E 'postgres|claudeproj-postgres' | head -1)
  if [[ -z "$DB_CONTAINER" ]]; then
    log_error "PostgreSQL container not found. Is it running?"
    exit 1
  fi
fi

log_info "Using PostgreSQL container: $DB_CONTAINER"

# Safety confirmation
echo ""
log_warn "=========================================="
log_warn "WARNING: This will DROP and RECREATE the database!"
log_warn "=========================================="
echo ""
echo "Database: $DB_NAME"
echo "Backup: $BACKUP_FILE"
echo ""
read -p "Are you sure you want to continue? (yes/no): " -r
echo ""

if [[ "$REPLY" != "yes" ]]; then
  log_info "Restore cancelled"
  exit 0
fi

# Stop application containers (to prevent DB access during restore)
log_info "Stopping application containers..."
cd "$APP_DIR"
docker compose -f docker-compose.prod.yml stop backend frontend nginx 2>/dev/null || true

# Terminate existing connections
log_info "Terminating existing database connections..."
docker exec "$DB_CONTAINER" psql -U "$DB_USER" -d postgres -c \
  "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '$DB_NAME' AND pid <> pg_backend_pid();" \
  2>/dev/null || true

# Drop and recreate database
log_info "Dropping database: $DB_NAME"
docker exec "$DB_CONTAINER" psql -U "$DB_USER" -d postgres -c "DROP DATABASE IF EXISTS $DB_NAME;"

log_info "Creating database: $DB_NAME"
docker exec "$DB_CONTAINER" psql -U "$DB_USER" -d postgres -c "CREATE DATABASE $DB_NAME;"

# Restore from backup
log_info "Restoring database from backup..."
zcat "$BACKUP_FILE" | docker exec -i "$DB_CONTAINER" psql -U "$DB_USER" -d "$DB_NAME"

# Verify restore
log_info "Verifying restore..."
TABLE_COUNT=$(docker exec "$DB_CONTAINER" psql -U "$DB_USER" -d "$DB_NAME" -t -c \
  "SELECT count(*) FROM information_schema.tables WHERE table_schema = 'public';" | tr -d ' ')
log_info "Tables restored: $TABLE_COUNT"

# Run migrations (to ensure schema is up to date)
log_info "Running migrations..."
docker compose -f docker-compose.prod.yml run --rm -T backend npx prisma migrate deploy

# Start application containers
log_info "Starting application containers..."
docker compose -f docker-compose.prod.yml up -d

# Summary
log_info "=========================================="
log_info "Restore completed successfully!"
log_info "=========================================="
echo ""
echo "Database: $DB_NAME"
echo "Tables: $TABLE_COUNT"
echo ""
echo "Check logs: docker compose -f docker-compose.prod.yml logs -f backend"

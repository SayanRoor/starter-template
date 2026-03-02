#!/bin/bash
#
# deploy.sh - Main deployment script for production
# Usage: ./scripts/deploy.sh [OPTIONS]
#
# Options:
#   --build      Build images locally (default)
#   --pull       Pull images from GHCR
#   --skip-migrate  Skip database migrations
#   --branch     Git branch to deploy (default: main)
#
# This script is idempotent - safe to run multiple times.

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
log_step() { echo -e "${BLUE}[STEP]${NC} $1"; }

# Configuration
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
COMPOSE_FILE="$APP_DIR/docker-compose.prod.yml"
ENV_FILE="$APP_DIR/.env.production"
TIMEOUT=120

# Parse arguments
BUILD_MODE="build"
SKIP_MIGRATE=false
BRANCH="main"

while [[ $# -gt 0 ]]; do
  case $1 in
    --build)
      BUILD_MODE="build"
      shift
      ;;
    --pull)
      BUILD_MODE="pull"
      shift
      ;;
    --skip-migrate)
      SKIP_MIGRATE=true
      shift
      ;;
    --branch)
      BRANCH="$2"
      shift 2
      ;;
    *)
      log_error "Unknown option: $1"
      exit 1
      ;;
  esac
done

log_info "Starting deployment (mode: $BUILD_MODE, branch: $BRANCH)"

# Check for required files
if [[ ! -f "$ENV_FILE" ]]; then
  log_error "Environment file not found: $ENV_FILE"
  log_error "Copy .env.production.example to .env.production and fill in values"
  exit 1
fi

# Load environment
set -a
source "$ENV_FILE"
set +a

# Check for DOMAIN
if [[ -z "${DOMAIN:-}" ]]; then
  log_error "DOMAIN not set in $ENV_FILE"
  exit 1
fi

# Pull latest code
log_step "Pulling latest code from branch: $BRANCH"
git fetch origin "$BRANCH"
git checkout "$BRANCH"
git pull origin "$BRANCH"

# Generate nginx.conf from template
log_step "Generating nginx configuration..."
if [[ -f "$APP_DIR/nginx/nginx.conf.template" ]]; then
  # Check if SSL certs exist
  if [[ -f "/etc/letsencrypt/live/$DOMAIN/fullchain.pem" ]]; then
    log_info "SSL certificates found, using production nginx config"
    DOMAIN="$DOMAIN" envsubst < "$APP_DIR/nginx/nginx.conf.template" > "$APP_DIR/nginx/nginx.conf"
  else
    log_warn "SSL certificates not found, using HTTP-only nginx config"
  fi
fi

# Build or pull Docker images
log_step "Docker images: $BUILD_MODE"
cd "$APP_DIR"

if [[ "$BUILD_MODE" == "build" ]]; then
  log_info "Building Docker images..."
  docker compose -f "$COMPOSE_FILE" build --no-cache
elif [[ "$BUILD_MODE" == "pull" ]]; then
  log_info "Pulling Docker images from registry..."

  # Set image tags from GHCR
  REGISTRY="${REGISTRY:-ghcr.io}"
  REPO="${REPO:-$(git config --get remote.origin.url | sed 's/.*github.com[/:]//' | sed 's/.git$//')}"

  export BACKEND_IMAGE="$REGISTRY/$REPO/backend:$BRANCH"
  export FRONTEND_IMAGE="$REGISTRY/$REPO/frontend:$BRANCH"

  docker pull "$BACKEND_IMAGE"
  docker pull "$FRONTEND_IMAGE"
fi

# Run database migrations
if [[ "$SKIP_MIGRATE" == false ]]; then
  log_step "Running database migrations..."

  # Start postgres if not running
  docker compose -f "$COMPOSE_FILE" up -d postgres redis

  # Wait for postgres to be ready
  log_info "Waiting for PostgreSQL..."
  for i in {1..30}; do
    if docker compose -f "$COMPOSE_FILE" exec -T postgres pg_isready -U "${POSTGRES_USER:-postgres}" > /dev/null 2>&1; then
      log_info "PostgreSQL is ready"
      break
    fi
    sleep 1
  done

  # Run migrations
  docker compose -f "$COMPOSE_FILE" run --rm -T backend npx prisma migrate deploy
  log_info "Migrations completed"
fi

# Start all services
log_step "Starting services..."
docker compose -f "$COMPOSE_FILE" up -d

# Health verification
log_step "Verifying service health (timeout: ${TIMEOUT}s)..."

check_health() {
  local service="$1"
  local url="$2"
  local expected="${3:-200}"

  local response
  response=$(curl -s -o /dev/null -w "%{http_code}" "$url" 2>/dev/null || echo "000")

  if [[ "$response" == "$expected" ]]; then
    return 0
  else
    return 1
  fi
}

start_time=$(date +%s)
all_healthy=false

while true; do
  current_time=$(date +%s)
  elapsed=$((current_time - start_time))

  if [[ $elapsed -ge $TIMEOUT ]]; then
    log_error "Health check timeout after ${TIMEOUT}s"
    break
  fi

  # Check each service
  backend_healthy=false
  frontend_healthy=false

  if check_health "backend" "http://localhost:4000/api/v1/health"; then
    backend_healthy=true
  fi

  if check_health "frontend" "http://localhost:3000/"; then
    frontend_healthy=true
  fi

  if [[ "$backend_healthy" == true && "$frontend_healthy" == true ]]; then
    all_healthy=true
    break
  fi

  echo -n "."
  sleep 2
done

echo ""

if [[ "$all_healthy" == true ]]; then
  log_info "All services are healthy!"
else
  log_error "Some services failed health checks"
  log_info "Service status:"
  docker compose -f "$COMPOSE_FILE" ps
  exit 1
fi

# Cleanup old images
log_step "Cleaning up old Docker images..."
docker image prune -f

# Summary
log_info "=========================================="
log_info "Deployment completed successfully!"
log_info "=========================================="
echo ""
echo "Services:"
docker compose -f "$COMPOSE_FILE" ps
echo ""
echo "Logs: docker compose -f docker-compose.prod.yml logs -f"
echo "Health check: ./scripts/health-check.sh"

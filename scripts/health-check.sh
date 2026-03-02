#!/bin/bash
#
# health-check.sh - Service health verification script
# Usage: ./scripts/health-check.sh
#
# Checks health of all services and returns exit code 0/1 for monitoring.
# Can be used with cron or external monitoring systems.

set -euo pipefail

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
ENV_FILE="$APP_DIR/.env.production"

# Load environment
if [[ -f "$ENV_FILE" ]]; then
  set -a
  source "$ENV_FILE"
  set +a
fi

# Service configuration
DB_CONTAINER="${DB_CONTAINER:-postgres}"
REDIS_CONTAINER="${REDIS_CONTAINER:-redis}"
DB_USER="${POSTGRES_USER:-postgres}"
REDIS_PASSWORD="${REDIS_PASSWORD:-}"
DOMAIN="${DOMAIN:-localhost}"

# Results array
declare -A RESULTS

# Check function
check_service() {
  local name="$1"
  local check_cmd="$2"

  if eval "$check_cmd" > /dev/null 2>&1; then
    RESULTS["$name"]="✅ OK"
    return 0
  else
    RESULTS["$name"]="❌ FAIL"
    return 1
  fi
}

# Find container names
find_container() {
  local pattern="$1"
  docker ps --format '{{.Names}}' | grep -E "$pattern" | head -1
}

echo -e "${BLUE}Health Check - $(date '+%Y-%m-%d %H:%M:%S')${NC}"
echo "=========================================="

# 1. Check PostgreSQL
echo -n "Checking PostgreSQL... "
DB_CONTAINER=$(find_container 'postgres|claudeproj-postgres')
if [[ -n "$DB_CONTAINER" ]]; then
  if docker exec "$DB_CONTAINER" pg_isready -U "$DB_USER" > /dev/null 2>&1; then
    RESULTS["PostgreSQL"]="✅ OK"
    echo -e "${GREEN}OK${NC}"
  else
    RESULTS["PostgreSQL"]="❌ FAIL"
    echo -e "${RED}FAIL${NC}"
  fi
else
  RESULTS["PostgreSQL"]="❌ NOT FOUND"
  echo -e "${RED}NOT FOUND${NC}"
fi

# 2. Check Redis
echo -n "Checking Redis... "
REDIS_CONTAINER=$(find_container 'redis|claudeproj-redis')
if [[ -n "$REDIS_CONTAINER" ]]; then
  if [[ -n "$REDIS_PASSWORD" ]]; then
    REDIS_CMD="docker exec $REDIS_CONTAINER redis-cli -a '$REDIS_PASSWORD' --no-auth-warning ping"
  else
    REDIS_CMD="docker exec $REDIS_CONTAINER redis-cli ping"
  fi

  if eval "$REDIS_CMD" 2>/dev/null | grep -q "PONG"; then
    RESULTS["Redis"]="✅ OK"
    echo -e "${GREEN}OK${NC}"
  else
    RESULTS["Redis"]="❌ FAIL"
    echo -e "${RED}FAIL${NC}"
  fi
else
  RESULTS["Redis"]="❌ NOT FOUND"
  echo -e "${RED}NOT FOUND${NC}"
fi

# 3. Check Backend API
echo -n "Checking Backend API... "
BACKEND_HEALTH=$(curl -s -o /dev/null -w "%{http_code}" "http://localhost:4000/api/v1/health" 2>/dev/null || echo "000")
if [[ "$BACKEND_HEALTH" == "200" ]]; then
  RESULTS["Backend"]="✅ OK (200)"
  echo -e "${GREEN}OK${NC}"
else
  RESULTS["Backend"]="❌ FAIL ($BACKEND_HEALTH)"
  echo -e "${RED}FAIL ($BACKEND_HEALTH)${NC}"
fi

# 4. Check Frontend
echo -n "Checking Frontend... "
FRONTEND_HEALTH=$(curl -s -o /dev/null -w "%{http_code}" "http://localhost:3000/" 2>/dev/null || echo "000")
if [[ "$FRONTEND_HEALTH" == "200" ]]; then
  RESULTS["Frontend"]="✅ OK (200)"
  echo -e "${GREEN}OK${NC}"
else
  RESULTS["Frontend"]="❌ FAIL ($FRONTEND_HEALTH)"
  echo -e "${RED}FAIL ($FRONTEND_HEALTH)${NC}"
fi

# 5. Check Nginx
echo -n "Checking Nginx... "
NGINX_CONTAINER=$(find_container 'nginx|claudeproj-nginx')
if [[ -n "$NGINX_CONTAINER" ]]; then
  if docker exec "$NGINX_CONTAINER" nginx -t > /dev/null 2>&1; then
    RESULTS["Nginx"]="✅ OK"
    echo -e "${GREEN}OK${NC}"
  else
    RESULTS["Nginx"]="❌ FAIL"
    echo -e "${RED}FAIL${NC}"
  fi
else
  RESULTS["Nginx"]="❌ NOT FOUND"
  echo -e "${RED}NOT FOUND${NC}"
fi

# 6. Check external access (if DOMAIN is set)
if [[ "$DOMAIN" != "localhost" && -n "$DOMAIN" ]]; then
  echo -n "Checking external access... "
  EXTERNAL_HEALTH=$(curl -s -o /dev/null -w "%{http_code}" "https://$DOMAIN/api/v1/health" --max-time 10 2>/dev/null || echo "000")
  if [[ "$EXTERNAL_HEALTH" == "200" ]]; then
    RESULTS["External"]="✅ OK (200)"
    echo -e "${GREEN}OK${NC}"
  else
    RESULTS["External"]="❌ FAIL ($EXTERNAL_HEALTH)"
    echo -e "${RED}FAIL ($EXTERNAL_HEALTH)${NC}"
  fi
fi

# Summary table
echo ""
echo "=========================================="
echo -e "${BLUE}Summary:${NC}"
echo "=========================================="
printf "%-15s %s\n" "Service" "Status"
printf "%-15s %s\n" "-------" "------"
for service in "${!RESULTS[@]}"; do
  printf "%-15s %b%s%b\n" "$service" "" "${RESULTS[$service]}" "$NC"
done

# Determine overall status
ALL_OK=true
for status in "${RESULTS[@]}"; do
  if [[ "$status" == *"FAIL"* ]] || [[ "$status" == *"NOT FOUND"* ]]; then
    ALL_OK=false
    break
  fi
done

echo ""
if [[ "$ALL_OK" == true ]]; then
  echo -e "${GREEN}All services healthy!${NC}"
  exit 0
else
  echo -e "${RED}Some services are unhealthy!${NC}"
  exit 1
fi

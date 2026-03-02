#!/bin/bash
#
# ssl-setup.sh - Let's Encrypt SSL certificate setup and auto-renewal
# Usage: sudo ./scripts/ssl-setup.sh [OPTIONS]
#
# Options:
#   --staging    Use Let's Encrypt staging server (for testing)
#   --email      Email for Let's Encrypt notifications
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

# Parse arguments
STAGING=false
EMAIL=""

while [[ $# -gt 0 ]]; do
  case $1 in
    --staging)
      STAGING=true
      shift
      ;;
    --email)
      EMAIL="$2"
      shift 2
      ;;
    *)
      log_error "Unknown option: $1"
      exit 1
      ;;
  esac
done

# Check if running as root
if [[ $EUID -ne 0 ]]; then
  log_error "This script must be run as root (use sudo)"
  exit 1
fi

# Load environment
if [[ -f "$ENV_FILE" ]]; then
  set -a
  source "$ENV_FILE"
  set +a
fi

# Check for DOMAIN
if [[ -z "${DOMAIN:-}" ]]; then
  log_error "DOMAIN not set. Set it in $ENV_FILE or export it"
  exit 1
fi

log_info "Setting up SSL for domain: $DOMAIN"

# Install certbot if not present
if ! command -v certbot &> /dev/null; then
  log_info "Installing certbot..."
  apt-get update -qq
  apt-get install -y -qq certbot
fi

# Check if certificate already exists
if [[ -f "/etc/letsencrypt/live/$DOMAIN/fullchain.pem" ]]; then
  log_warn "SSL certificate already exists for $DOMAIN"
  read -p "Do you want to renew it? (y/N): " -n 1 -r
  echo
  if [[ ! $REPLY =~ ^[Yy]$ ]]; then
    log_info "Skipping certificate generation"
    exit 0
  fi
fi

# Stop nginx to free port 80
log_info "Stopping nginx..."
cd "$APP_DIR"
docker compose -f docker-compose.prod.yml stop nginx 2>/dev/null || true

# Certbot command options
CERTBOT_OPTS="--standalone --non-interactive --agree-tos"
CERTBOT_OPTS="$CERTBOT_OPTS -d $DOMAIN -d www.$DOMAIN"

if [[ -n "$EMAIL" ]]; then
  CERTBOT_OPTS="$CERTBOT_OPTS --email $EMAIL"
else
  CERTBOT_OPTS="$CERTBOT_OPTS --register-unsafely-without-email"
fi

if [[ "$STAGING" == true ]]; then
  log_warn "Using Let's Encrypt STAGING server (certificates will not be trusted)"
  CERTBOT_OPTS="$CERTBOT_OPTS --test-cert"
fi

# Run certbot
log_info "Obtaining SSL certificate..."
certbot certonly $CERTBOT_OPTS

# Check if certificate was obtained
if [[ ! -f "/etc/letsencrypt/live/$DOMAIN/fullchain.pem" ]]; then
  log_error "Failed to obtain SSL certificate"
  exit 1
fi

log_info "SSL certificate obtained successfully"

# Generate nginx.conf from template
log_info "Generating nginx configuration..."
if [[ -f "$APP_DIR/nginx/nginx.conf.template" ]]; then
  DOMAIN="$DOMAIN" envsubst < "$APP_DIR/nginx/nginx.conf.template" > "$APP_DIR/nginx/nginx.conf"
  log_info "Nginx configuration updated"
fi

# Start nginx
log_info "Starting nginx..."
docker compose -f docker-compose.prod.yml up -d nginx

# Setup auto-renewal cron job
log_info "Setting up auto-renewal cron job..."
CRON_JOB="0 3 * * * certbot renew --quiet --post-hook 'docker compose -f $APP_DIR/docker-compose.prod.yml restart nginx'"

# Remove existing certbot renewal cron if exists
(crontab -l 2>/dev/null | grep -v "certbot renew") | crontab -

# Add new cron job
(crontab -l 2>/dev/null; echo "$CRON_JOB") | crontab -

log_info "Auto-renewal cron job installed (runs daily at 3 AM)"

# Summary
log_info "=========================================="
log_info "SSL setup completed successfully!"
log_info "=========================================="
echo ""
echo "Certificate location: /etc/letsencrypt/live/$DOMAIN/"
echo "Auto-renewal: Daily at 3 AM"
echo ""
echo "Test SSL: https://www.ssllabs.com/ssltest/analyze.html?d=$DOMAIN"

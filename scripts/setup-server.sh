#!/bin/bash
#
# setup-server.sh - One-time Ubuntu 24 VPS provisioning script
# Usage: sudo ./scripts/setup-server.sh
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

# Check if running as root
if [[ $EUID -ne 0 ]]; then
  log_error "This script must be run as root (use sudo)"
  exit 1
fi

# Configuration
DEPLOY_USER="${DEPLOY_USER:-deploy}"
APP_DIR="/opt/app"
BACKUPS_DIR="/opt/backups"
SWAP_SIZE="2G"

log_info "Starting Ubuntu 24 VPS setup..."

# Update system packages
log_info "Updating system packages..."
apt-get update -qq
apt-get upgrade -y -qq

# Install required packages
log_info "Installing required packages..."
apt-get install -y -qq \
  curl \
  wget \
  git \
  jq \
  gettext-base \
  fail2ban \
  ufw \
  ca-certificates \
  gnupg \
  lsb-release

# Install Docker if not present
if ! command -v docker &> /dev/null; then
  log_info "Installing Docker..."

  # Add Docker's official GPG key
  install -m 0755 -d /etc/apt/keyrings
  curl -fsSL https://download.docker.com/linux/ubuntu/gpg | gpg --dearmor -o /etc/apt/keyrings/docker.gpg
  chmod a+r /etc/apt/keyrings/docker.gpg

  # Add Docker repository
  echo \
    "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/ubuntu \
    $(. /etc/os-release && echo "$VERSION_CODENAME") stable" | \
    tee /etc/apt/sources.list.d/docker.list > /dev/null

  apt-get update -qq
  apt-get install -y -qq docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin

  # Enable Docker
  systemctl enable docker
  systemctl start docker

  log_info "Docker installed successfully"
else
  log_info "Docker already installed"
fi

# Create deploy user if not exists
if ! id "$DEPLOY_USER" &>/dev/null; then
  log_info "Creating deploy user..."
  useradd -m -s /bin/bash "$DEPLOY_USER"
  log_info "Deploy user created. Set password with: passwd $DEPLOY_USER"
else
  log_info "Deploy user already exists"
fi

# Add deploy user to docker group
usermod -aG docker "$DEPLOY_USER"

# Add deploy user to sudoers (passwordless for specific commands)
if [[ ! -f /etc/sudoers.d/deploy ]]; then
  log_info "Adding deploy user to sudoers..."
  echo "$DEPLOY_USER ALL=(ALL) NOPASSWD: /usr/bin/docker, /usr/bin/docker-compose, /usr/local/bin/docker-compose" > /etc/sudoers.d/deploy
  chmod 440 /etc/sudoers.d/deploy
fi

# Setup UFW firewall
log_info "Configuring UFW firewall..."
ufw --force reset
ufw default deny incoming
ufw default allow outgoing
ufw allow 22/tcp   # SSH
ufw allow 80/tcp   # HTTP
ufw allow 443/tcp  # HTTPS
ufw --force enable

log_info "UFW firewall configured"

# Setup swap if not exists
if [[ ! -f /swapfile ]]; then
  log_info "Setting up ${SWAP_SIZE} swap..."
  fallocate -l "$SWAP_SIZE" /swapfile
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile

  # Add to fstab
  echo '/swapfile none swap sw 0 0' >> /etc/fstab

  # Swappiness
  echo 'vm.swappiness=10' >> /etc/sysctl.conf

  log_info "Swap configured"
else
  log_info "Swap already exists"
fi

# Sysctl tuning for production (idempotent — skip if already applied)
if ! grep -q "# Production tuning for web applications" /etc/sysctl.conf 2>/dev/null; then
  log_info "Applying sysctl tuning..."
  cat >> /etc/sysctl.conf << 'EOF'

# Production tuning for web applications
net.core.somaxconn = 65535
net.core.netdev_max_backlog = 65535
net.ipv4.tcp_max_syn_backlog = 65535
net.ipv4.tcp_tw_reuse = 1
net.ipv4.ip_local_port_range = 1024 65535
net.ipv4.tcp_fin_timeout = 15
fs.file-max = 2097152
vm.max_map_count = 262144
EOF
else
  log_info "Sysctl tuning already applied"
fi

sysctl -p

# Configure fail2ban
log_info "Configuring fail2ban..."
cat > /etc/fail2ban/jail.local << 'EOF'
[DEFAULT]
bantime = 1h
findtime = 10m
maxretry = 5

[sshd]
enabled = true
port = ssh
filter = sshd
logpath = /var/log/auth.log
maxretry = 3
bantime = 1h
EOF

systemctl enable fail2ban
systemctl restart fail2ban

# Create application directories
log_info "Creating application directories..."
mkdir -p "$APP_DIR"
mkdir -p "$BACKUPS_DIR/daily"
mkdir -p "$BACKUPS_DIR/weekly"
chown -R "$DEPLOY_USER:$DEPLOY_USER" "$APP_DIR"
chown -R "$DEPLOY_USER:$DEPLOY_USER" "$BACKUPS_DIR"

# Setup log rotation for app logs
log_info "Setting up log rotation..."
cat > /etc/logrotate.d/app << 'EOF'
/opt/app/logs/*.log {
  daily
  missingok
  rotate 14
  compress
  delaycompress
  notifempty
  create 0640 deploy deploy
  sharedscripts
  postrotate
    docker compose -f /opt/app/docker-compose.prod.yml exec -T nginx nginx -s reopen 2>/dev/null || true
  endscript
}
EOF

# Summary
log_info "=========================================="
log_info "Server setup complete!"
log_info "=========================================="
echo ""
echo "Next steps:"
echo "1. Set password for deploy user: sudo passwd $DEPLOY_USER"
echo "2. Setup SSH key authentication for deploy user"
echo "3. Clone repository to $APP_DIR"
echo "4. Copy .env.production to $APP_DIR"
echo "5. Run ./scripts/ssl-setup.sh to setup SSL certificates"
echo "6. Run ./scripts/deploy.sh to deploy the application"
echo ""
log_info "Firewall status:"
ufw status

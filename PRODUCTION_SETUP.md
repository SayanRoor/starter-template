# 🚀 Production Setup Guide

Complete guide for deploying the application to production.

## 📋 Table of Contents

- [Prerequisites](#prerequisites)
- [Environment Setup](#environment-setup)
- [Database Setup](#database-setup)
- [Docker Deployment](#docker-deployment)
- [Dockploy Deployment](#dockploy-deployment)
- [CI/CD Setup](#cicd-setup)
- [Monitoring & Logging](#monitoring--logging)
- [Security Checklist](#security-checklist)
- [Troubleshooting](#troubleshooting)

---

## Prerequisites

### Required Services

- **Server**: VPS with at least 2GB RAM, 2 CPU cores
- **Domain**: Configured with DNS pointing to your server
- **SSL Certificate**: Let's Encrypt or custom SSL
- **PostgreSQL**: Version 14+ (managed service recommended)
- **Redis**: Version 7+ (optional but recommended)
- **S3 Storage**: AWS S3 or compatible (MinIO, DigitalOcean Spaces, etc.)

### Required Tools

```bash
# Install Docker and Docker Compose
curl -fsSL https://get.docker.com -o get-docker.sh
sh get-docker.sh

# Install Node.js 20 (for local development)
curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
apt-get install -y nodejs

# Install pnpm
corepack enable pnpm
```

---

## Environment Setup

### 1. Clone Repository

```bash
git clone https://github.com/your-org/your-repo.git
cd your-repo
```

### 2. Create Environment Files

```bash
# Copy production environment template
cp .env.production.example .env.production

# Edit with your values
nano .env.production
```

### Required Environment Variables

```env
# Production Environment
NODE_ENV=production
PORT=4000
FRONTEND_URL=https://your-domain.com
BACKEND_URL=https://api.your-domain.com

# Database (use managed PostgreSQL service)
DATABASE_URL="postgresql://user:password@db.provider.com:5432/prod_db?schema=public"

# Authentication
SESSION_SECRET=<generate-with-openssl-rand-base64-32>
LUCIA_SECRET=<generate-with-openssl-rand-base64-32>

# S3 Storage
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=<your-access-key>
AWS_SECRET_ACCESS_KEY=<your-secret-key>
AWS_S3_BUCKET=<your-bucket>
AWS_S3_ENDPOINT=https://s3.amazonaws.com

# Redis (for sessions)
REDIS_URL=redis://redis.provider.com:6379
REDIS_PASSWORD=<your-redis-password>
```

### Generate Secrets

```bash
# Generate SESSION_SECRET
openssl rand -base64 32

# Generate LUCIA_SECRET
openssl rand -base64 32
```

---

## Database Setup

### 1. Create Production Database

Using managed PostgreSQL (recommended):

- **AWS RDS**: Create PostgreSQL instance
- **DigitalOcean**: Create Managed Database
- **Supabase**: Create project and get connection string
- **Railway**: Create PostgreSQL service

### 2. Run Migrations

```bash
# Install dependencies
pnpm install

# Generate Prisma Client
pnpm --filter @app/backend db:generate

# Run migrations
DATABASE_URL="<your-production-db-url>" pnpm --filter @app/backend db:migrate

# (Optional) Seed initial data
DATABASE_URL="<your-production-db-url>" pnpm --filter @app/backend db:seed
```

### 3. Backup Strategy

```bash
# Daily backup script
#!/bin/bash
pg_dump $DATABASE_URL | gzip > backup-$(date +%Y%m%d-%H%M%S).sql.gz

# Upload to S3
aws s3 cp backup-*.sql.gz s3://your-backup-bucket/database/
```

---

## Docker Deployment

### Option 1: Docker Compose (Self-Hosted)

#### 1. Build Images

```bash
# Build both frontend and backend
docker-compose -f docker-compose.prod.yml build
```

#### 2. Start Services

```bash
# Start all services
docker-compose -f docker-compose.prod.yml up -d

# Check status
docker-compose -f docker-compose.prod.yml ps

# View logs
docker-compose -f docker-compose.prod.yml logs -f
```

#### 3. Run Migrations

```bash
# Run database migrations
docker-compose -f docker-compose.prod.yml exec backend pnpm db:migrate
```

#### 4. Nginx Configuration

Create `/etc/nginx/sites-available/your-app`:

```nginx
upstream frontend {
    server localhost:3000;
}

upstream backend {
    server localhost:4000;
}

server {
    listen 80;
    server_name your-domain.com www.your-domain.com;
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    server_name your-domain.com www.your-domain.com;

    ssl_certificate /etc/letsencrypt/live/your-domain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/your-domain.com/privkey.pem;

    # Frontend
    location / {
        proxy_pass http://frontend;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }

    # Backend API
    location /api {
        proxy_pass http://backend;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # tRPC endpoint
    location /trpc {
        proxy_pass http://backend;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
    }

    # Health check
    location /health {
        proxy_pass http://backend;
        access_log off;
    }
}
```

Enable site:

```bash
ln -s /etc/nginx/sites-available/your-app /etc/nginx/sites-enabled/
nginx -t
systemctl reload nginx
```

---

## Dockploy Deployment

### 1. Connect to Dockploy

1. Open Dockploy dashboard
2. Create new project
3. Connect your Git repository

### 2. Configure Project

```yaml
# dockploy.yml
version: 1
project:
  name: production-app

services:
  backend:
    build:
      dockerfile: apps/backend/Dockerfile.prod
    environment:
      - NODE_ENV=production
      - DATABASE_URL=${DATABASE_URL}
      - SESSION_SECRET=${SESSION_SECRET}
    healthcheck:
      path: /health
      interval: 30s

  frontend:
    build:
      dockerfile: apps/frontend/Dockerfile.prod
    environment:
      - NODE_ENV=production
      - NEXT_PUBLIC_API_URL=${BACKEND_URL}
    domains:
      - your-domain.com
      - www.your-domain.com

databases:
  postgres:
    version: "16"
    database: production_db

  redis:
    version: "7"
```

### 3. Deploy

```bash
# Via Dockploy CLI
dockploy deploy

# Or via Git push
git push origin main
```

---

## CI/CD Setup

### GitHub Actions

Workflows are already configured in `.github/workflows/`:

1. **CI Workflow** (`.github/workflows/ci.yml`):
   - Runs on every push and PR
   - Linting, type-checking, testing
   - Build verification

2. **CD Workflow** (`.github/workflows/cd.yml`):
   - Runs on push to `main`
   - Builds and pushes Docker images
   - Triggers deployment

### Required Secrets

Add these secrets in GitHub repository settings:

```
DOCKPLOY_WEBHOOK_URL=https://your-dockploy-instance.com/webhook/...
DATABASE_URL=postgresql://...
SESSION_SECRET=...
LUCIA_SECRET=...
AWS_ACCESS_KEY_ID=...
AWS_SECRET_ACCESS_KEY=...
REDIS_URL=...
REDIS_PASSWORD=...
```

---

## Monitoring & Logging

### Application Logging

```typescript
// Backend: Use built-in NestJS logger
import { Logger } from '@nestjs/common';

const logger = new Logger('ServiceName');
logger.log('Info message');
logger.error('Error message');
logger.warn('Warning message');
```

### Health Checks

```bash
# Backend health
curl https://api.your-domain.com/health

# Response:
# {
#   "status": "ok",
#   "timestamp": "2024-01-11T...",
#   "uptime": 12345
# }

# Database health
curl https://api.your-domain.com/health/ready

# Response:
# {
#   "status": "ready",
#   "database": "connected"
# }
```

### Monitoring Tools (Optional)

#### Sentry (Error Tracking)

```bash
pnpm add @sentry/nextjs @sentry/node

# Add SENTRY_DSN to environment
SENTRY_DSN=https://...@sentry.io/...
```

#### New Relic (APM)

```bash
pnpm add newrelic

# Add NEW_RELIC_LICENSE_KEY
NEW_RELIC_LICENSE_KEY=...
```

---

## Security Checklist

### Pre-Deployment

- [ ] All environment variables are set correctly
- [ ] Secrets are generated with cryptographically secure methods
- [ ] Database credentials are strong and unique
- [ ] SSL certificates are installed and valid
- [ ] CORS is configured for production domains only
- [ ] Rate limiting is enabled
- [ ] Helmet security headers are enabled
- [ ] No sensitive data in Git repository
- [ ] `.env` files are in `.gitignore`

### Post-Deployment

- [ ] HTTPS is working correctly
- [ ] Health check endpoints respond
- [ ] Database migrations ran successfully
- [ ] S3 uploads work correctly
- [ ] Authentication flow works
- [ ] API rate limiting is active
- [ ] Logs are being captured
- [ ] Backups are automated

### Regular Maintenance

- [ ] Update dependencies monthly
- [ ] Review security advisories
- [ ] Monitor error logs
- [ ] Check database performance
- [ ] Verify backups work
- [ ] Test disaster recovery

---

## Troubleshooting

### Database Connection Issues

```bash
# Test database connection
psql $DATABASE_URL

# If connection fails:
# 1. Check firewall rules
# 2. Verify DATABASE_URL format
# 3. Check database server status
```

### Docker Container Crashes

```bash
# Check container logs
docker logs <container-id>

# Check container status
docker ps -a

# Restart container
docker-compose restart <service-name>
```

### Migration Failures

```bash
# Reset database (DANGER: data loss)
pnpm --filter @app/backend db:push --force-reset

# Or manually fix migration
pnpm --filter @app/backend db:migrate reset
```

### SSL Certificate Issues

```bash
# Renew Let's Encrypt certificate
certbot renew

# Test certificate
openssl s_client -connect your-domain.com:443
```

### High Memory Usage

```bash
# Check memory usage
docker stats

# Increase container memory limit
docker-compose.prod.yml:
  backend:
    deploy:
      resources:
        limits:
          memory: 1G
```

---

## Performance Optimization

### Database

```sql
-- Add indexes for common queries
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_sessions_user_id ON sessions(user_id);

-- Enable connection pooling
-- In DATABASE_URL: ?connection_limit=10
```

### Caching

```typescript
// Use Redis for session storage
import { RedisStore } from 'connect-redis';

// Cache expensive queries
const cachedResult = await redis.get(cacheKey);
if (cachedResult) return JSON.parse(cachedResult);
```

### CDN

- Use CloudFlare or similar CDN for static assets
- Enable Next.js image optimization
- Use S3/CloudFront for uploads

---

## Backup & Recovery

### Automated Backups

```bash
# Cron job for daily backups
0 2 * * * /path/to/backup.sh

# backup.sh
#!/bin/bash
DATE=$(date +%Y%m%d-%H%M%S)
pg_dump $DATABASE_URL | gzip > /backups/db-$DATE.sql.gz
aws s3 cp /backups/db-$DATE.sql.gz s3://backups/database/
find /backups -name "db-*.sql.gz" -mtime +7 -delete
```

### Disaster Recovery

```bash
# Restore from backup
gunzip -c backup.sql.gz | psql $DATABASE_URL

# Verify restoration
psql $DATABASE_URL -c "SELECT COUNT(*) FROM users;"
```

---

## Scaling

### Horizontal Scaling

```yaml
# docker-compose.prod.yml
services:
  backend:
    deploy:
      replicas: 3

  frontend:
    deploy:
      replicas: 2
```

### Database Scaling

- Use read replicas for read-heavy workloads
- Enable connection pooling (PgBouncer)
- Consider sharding for massive scale

---

## Support

For issues and questions:

- **Documentation**: See [docs/](./docs/)
- **Issues**: GitHub Issues
- **Security**: security@your-domain.com

---

**Last Updated**: January 2026
**Version**: 1.0.0

# Makefile - Convenience commands for development and deployment
# Usage: make <target>
#
# Run 'make help' to see all available targets.

SHELL := /bin/bash
.DEFAULT_GOAL := help

# Colors for output
CYAN := \033[36m
GREEN := \033[32m
YELLOW := \033[33m
NC := \033[0m

# Directories
APP_DIR := $(shell pwd)
SCRIPTS_DIR := $(APP_DIR)/scripts

# Docker compose files
DEV_COMPOSE := docker-compose.yml
PROD_COMPOSE := docker-compose.prod.yml

# ============================================
# Development
# ============================================

# dev: Start development environment
.PHONY: dev
dev:
	@echo "$(CYAN)Starting development environment...$(NC)"
	docker compose -f $(DEV_COMPOSE) up -d
	@echo "$(GREEN)Development environment started$(NC)"
	@echo "Backend: http://localhost:4000"
	@echo "Frontend: http://localhost:3000"

# dev-docker: Start development with Docker (includes hot reload)
.PHONY: dev-docker
dev-docker: dev

# dev-down: Stop development environment
.PHONY: dev-down
dev-down:
	@echo "$(CYAN)Stopping development environment...$(NC)"
	docker compose -f $(DEV_COMPOSE) down
	@echo "$(GREEN)Development environment stopped$(NC)"

# dev-logs: View development logs
.PHONY: dev-logs
dev-logs:
	docker compose -f $(DEV_COMPOSE) logs -f

# ============================================
# Production Docker
# ============================================

# build: Build production Docker images
.PHONY: build
build:
	@echo "$(CYAN)Building production images...$(NC)"
	docker compose -f $(PROD_COMPOSE) build --no-cache
	@echo "$(GREEN)Build complete$(NC)"

# up: Start production environment
.PHONY: up
up:
	@echo "$(CYAN)Starting production environment...$(NC)"
	docker compose -f $(PROD_COMPOSE) up -d
	@echo "$(GREEN)Production environment started$(NC)"

# down: Stop production environment
.PHONY: down
down:
	@echo "$(CYAN)Stopping production environment...$(NC)"
	docker compose -f $(PROD_COMPOSE) down
	@echo "$(GREEN)Production environment stopped$(NC)"

# logs: View production logs
.PHONY: logs
logs:
	docker compose -f $(PROD_COMPOSE) logs -f

# ps: Show running containers
.PHONY: ps
ps:
	@echo "$(CYAN)Running containers:$(NC)"
	docker compose -f $(PROD_COMPOSE) ps

# restart: Restart all services
.PHONY: restart
restart: down up

# ============================================
# Deployment
# ============================================

# deploy: Deploy to production (build locally)
.PHONY: deploy
deploy:
	@echo "$(CYAN)Deploying to production (build mode)...$(NC)"
	$(SCRIPTS_DIR)/deploy.sh --build

# deploy-pull: Deploy to production (pull from registry)
.PHONY: deploy-pull
deploy-pull:
	@echo "$(CYAN)Deploying to production (pull mode)...$(NC)"
	$(SCRIPTS_DIR)/deploy.sh --pull

# setup-server: Setup VPS server (run once)
.PHONY: setup-server
setup-server:
	@echo "$(CYAN)Setting up server...$(NC)"
	sudo $(SCRIPTS_DIR)/setup-server.sh

# ssl-setup: Setup SSL certificates
.PHONY: ssl-setup
ssl-setup:
	@echo "$(CYAN)Setting up SSL...$(NC)"
	sudo $(SCRIPTS_DIR)/ssl-setup.sh

# ============================================
# Database
# ============================================

# migrate: Run database migrations
.PHONY: migrate
migrate:
	@echo "$(CYAN)Running migrations...$(NC)"
	docker compose -f $(PROD_COMPOSE) run --rm -T backend npx prisma migrate deploy
	@echo "$(GREEN)Migrations complete$(NC)"

# seed: Seed database with initial data
.PHONY: seed
seed:
	@echo "$(CYAN)Seeding database...$(NC)"
	docker compose -f $(PROD_COMPOSE) run --rm -T backend npx prisma db seed
	@echo "$(GREEN)Seeding complete$(NC)"

# studio: Open Prisma Studio
.PHONY: studio
studio:
	@echo "$(CYAN)Opening Prisma Studio...$(NC)"
	docker compose -f $(PROD_COMPOSE) run --rm -T backend npx prisma studio

# ============================================
# Operations
# ============================================

# backup: Create database backup
.PHONY: backup
backup:
	@echo "$(CYAN)Creating backup...$(NC)"
	$(SCRIPTS_DIR)/backup.sh

# restore: Restore database from backup
.PHONY: restore
restore:
	$(SCRIPTS_DIR)/restore.sh

# health-check: Check service health
.PHONY: health-check
health-check:
	$(SCRIPTS_DIR)/health-check.sh

# ============================================
# Cleanup
# ============================================

# clean: Remove unused Docker resources
.PHONY: clean
clean:
	@echo "$(CYAN)Cleaning up Docker resources...$(NC)"
	docker system prune -f
	docker image prune -f
	@echo "$(GREEN)Cleanup complete$(NC)"

# clean-all: Remove all Docker resources (including volumes)
.PHONY: clean-all
clean-all:
	@echo "$(YELLOW)WARNING: This will remove all Docker resources including volumes!$(NC)"
	@read -p "Are you sure? (y/N): " confirm && [ "$$confirm" = "y" ] || exit 1
	docker system prune -a -f --volumes
	@echo "$(GREEN)Full cleanup complete$(NC)"

# ============================================
# Validation
# ============================================

# validate: Validate configuration files
.PHONY: validate
validate:
	@echo "$(CYAN)Validating configuration files...$(NC)"
	@echo "Checking docker-compose.yml..."
	@docker compose -f $(DEV_COMPOSE) config > /dev/null && echo "  $(GREEN)✓ docker-compose.yml valid$(NC)" || echo "  $(RED)✗ docker-compose.yml invalid$(NC)"
	@echo "Checking docker-compose.prod.yml..."
	@docker compose -f $(PROD_COMPOSE) config > /dev/null && echo "  $(GREEN)✓ docker-compose.prod.yml valid$(NC)" || echo "  $(RED)✗ docker-compose.prod.yml invalid$(NC)"
	@echo "Checking shell scripts..."
	@for script in $(SCRIPTS_DIR)/*.sh; do \
		bash -n $$script && echo "  $(GREEN)✓ $$(basename $$script)$(NC)" || echo "  $(RED)✗ $$(basename $$script)$(NC)"; \
	done
	@echo "$(GREEN)Validation complete$(NC)"

# ============================================
# Help
# ============================================

# help: Show this help message
.PHONY: help
help:
	@echo ""
	@echo "$(CYAN)Available commands:$(NC)"
	@echo ""
	@echo "$(YELLOW)Development:$(NC)"
	@grep -E '^# [a-z-]+:' $(MAKEFILE_LIST) | grep -E '(dev|validate)' | sed 's/# /  make /' | sed 's/ - /: /'
	@echo ""
	@echo "$(YELLOW)Production Docker:$(NC)"
	@grep -E '^# [a-z-]+:' $(MAKEFILE_LIST) | grep -E '(build|up|down|logs|ps|restart)' | sed 's/# /  make /' | sed 's/ - /: /'
	@echo ""
	@echo "$(YELLOW)Deployment:$(NC)"
	@grep -E '^# [a-z-]+:' $(MAKEFILE_LIST) | grep -E '(deploy|setup|ssl)' | sed 's/# /  make /' | sed 's/ - /: /'
	@echo ""
	@echo "$(YELLOW)Database:$(NC)"
	@grep -E '^# [a-z-]+:' $(MAKEFILE_LIST) | grep -E '(migrate|seed|studio)' | sed 's/# /  make /' | sed 's/ - /: /'
	@echo ""
	@echo "$(YELLOW)Operations:$(NC)"
	@grep -E '^# [a-z-]+:' $(MAKEFILE_LIST) | grep -E '(backup|restore|health)' | sed 's/# /  make /' | sed 's/ - /: /'
	@echo ""
	@echo "$(YELLOW)Cleanup:$(NC)"
	@grep -E '^# [a-z-]+:' $(MAKEFILE_LIST) | grep -E '(clean)' | sed 's/# /  make /' | sed 's/ - /: /'
	@echo ""

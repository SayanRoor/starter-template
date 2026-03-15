# Multitenancy Starter Template

Production-ready full-stack monorepo with Next.js 14, NestJS, tRPC, and Prisma. Includes auth, RBAC, multitenancy, file storage, and audit logging out of the box — add your domain models on top.

## Tech Stack

### Frontend
- **Framework**: Next.js 14 (App Router)
- **UI**: Tailwind CSS + shadcn/ui
- **State**: Zustand + Immer
- **Data Fetching**: tRPC + TanStack Query
- **Forms**: React Hook Form + Zod
- **Testing**: Vitest + Playwright

### Backend
- **Framework**: NestJS 10
- **API**: tRPC (type-safe)
- **Auth**: Lucia 3.0
- **Database**: Prisma + PostgreSQL
- **Validation**: Zod
- **Storage**: AWS S3
- **Testing**: Vitest

### Infrastructure
- **Monorepo**: pnpm Workspaces
- **Linting**: Biome (replaces ESLint + Prettier)
- **CI/CD**: GitHub Actions
- **Containers**: Docker + Docker Compose
- **Deployment**: Dockploy / VPS

## Project Structure

```
├── apps/
│   ├── frontend/          # Next.js 14 application
│   │   ├── src/
│   │   │   ├── app/      # App Router pages
│   │   │   ├── lib/      # tRPC client, utils, stores
│   │   │   └── components/
│   │   └── package.json
│   │
│   └── backend/           # NestJS API
│       ├── src/
│       │   ├── trpc/     # tRPC setup
│       │   ├── modules/  # Feature modules
│       │   └── common/   # Shared utilities
│       ├── prisma/       # Database schema
│       └── package.json
│
├── packages/
│   ├── shared/           # Shared types, constants, utils
│   ├── ui/               # Shared UI components
│   └── config/           # Shared configs (Biome, Tailwind, TypeScript)
│
├── nginx/                # Nginx reverse proxy config
├── docs/                 # Documentation
├── biome.json           # Linter/Formatter config
└── docker-compose.yml   # Development environment
```

## What's Included

- **Auth**: Sign up, sign in, sign out, session management (Lucia v3)
- **Multitenancy**: Site model, user-site roles, tenant-scoped queries
- **RBAC**: 6 roles (Super Admin to Subscriber), capability-based permissions
- **Settings**: Key-value settings per site
- **User Management**: Assign roles, list site users
- **Activity Log**: Audit trail for all operations
- **File Storage**: S3 service (MinIO in dev, S3/R2 in prod)
- **Health Checks**: API and database connectivity

## Quick Start

### Prerequisites

- Node.js 20+
- pnpm 8+
- Docker & Docker Compose

### Installation

```bash
# Install pnpm
corepack enable pnpm

# Install dependencies
pnpm install

# Setup environment
cp .env.example .env    # edit with actual values

# Start services (PostgreSQL, Redis, MinIO)
docker-compose up -d postgres redis minio

# Generate Prisma client
pnpm --filter @app/backend db:generate

# Run database migrations
pnpm --filter @app/backend db:migrate

# Start development servers
pnpm dev
```

The app will be available at:
- Frontend: http://localhost:3000
- Backend: http://localhost:4000
- API Docs (Swagger): http://localhost:4000/api/docs

## Available Scripts

### Root Level

```bash
pnpm dev              # Start all apps in development
pnpm build            # Build all apps for production
pnpm test             # Run all tests
pnpm lint             # Lint all code (Biome)
pnpm type-check       # TypeScript type checking
```

### Frontend

```bash
pnpm --filter @app/frontend dev
pnpm --filter @app/frontend build
pnpm --filter @app/frontend test
pnpm --filter @app/frontend test:e2e
pnpm --filter @app/frontend lint        # biome check .
pnpm --filter @app/frontend lint:fix    # biome check --apply .
```

### Backend

```bash
pnpm --filter @app/backend start:dev
pnpm --filter @app/backend build
pnpm --filter @app/backend test
pnpm --filter @app/backend db:migrate
pnpm --filter @app/backend db:studio
```

## Environment Variables

See [.env.example](.env.example) for all available variables.

Required variables:
- `DATABASE_URL` — PostgreSQL connection string
- `SESSION_SECRET` — Session encryption key
- `LUCIA_SECRET` — Lucia auth secret
- `AWS_*` — S3 credentials

## Testing

```bash
pnpm test                                   # All tests
pnpm --filter @app/frontend test            # Frontend unit tests
pnpm --filter @app/backend test             # Backend unit tests
pnpm --filter @app/frontend test:e2e        # Playwright E2E
```

## Database

```bash
pnpm --filter @app/backend db:generate      # Generate Prisma client
pnpm --filter @app/backend db:migrate       # Create and apply migration
pnpm --filter @app/backend db:push          # Push schema (dev only)
pnpm --filter @app/backend db:studio        # Open Prisma Studio
```

## Docker

### Development

```bash
docker-compose up -d          # Start all services
docker-compose logs -f        # View logs
docker-compose down           # Stop all services
```

### Production

```bash
docker-compose -f docker-compose.prod.yml build
docker-compose -f docker-compose.prod.yml up -d
docker-compose -f docker-compose.prod.yml exec backend pnpm db:migrate
```

## Deployment

See [PRODUCTION_SETUP.md](PRODUCTION_SETUP.md) for detailed deployment instructions.

## Documentation

- **[PRODUCTION_SETUP.md](PRODUCTION_SETUP.md)** — Production deployment guide
- **[docs/AI_CONTEXT.md](docs/AI_CONTEXT.md)** — AI assistant quick reference
- **[docs/WORKFLOWS.md](docs/WORKFLOWS.md)** — Development workflows
- **[docs/checklists/](docs/checklists/)** — Code review and pre-deploy checklists

## Architecture Decisions

### Type Safety
- **tRPC** for end-to-end type safety without code generation
- **Zod** for runtime validation and type inference

### Authentication
- **Lucia** for modern session-based auth
- Session cookies (no JWT) — secure by default

### Code Quality
- **Biome** instead of ESLint + Prettier — single tool, 100x faster

### State Management
- **Zustand + Immer** for lightweight, type-safe global state
- **TanStack Query** (via tRPC) for server state

## License

MIT

# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

pnpm monorepo: Next.js 14 frontend + NestJS backend + shared Zod types. PostgreSQL, Redis, MinIO (S3), Docker. **Multitenancy starter with RBAC** — add your domain models on top of the infrastructure skeleton.

## Commands

```bash
# Development
pnpm dev                                    # both apps (concurrently)
pnpm --filter @app/frontend dev             # frontend only (port 3000)
pnpm --filter @app/backend start:dev        # backend only (port 4000)
docker-compose up -d                        # PostgreSQL + Redis + MinIO

# Quality
pnpm build                                  # build all
pnpm type-check                             # TypeScript check all
pnpm test                                   # Vitest all workspaces
pnpm --filter @app/frontend lint            # biome check (NOT eslint)
pnpm --filter @app/frontend lint:fix        # biome auto-fix

# Database
pnpm --filter @app/backend db:migrate       # prisma migrate dev
pnpm --filter @app/backend db:generate      # prisma generate
pnpm --filter @app/backend db:studio        # prisma studio GUI

# Single test file
pnpm --filter @app/frontend test -- src/lib/utils.test.ts
pnpm --filter @app/backend test -- src/modules/auth/auth.service.test.ts

# Watch mode
pnpm --filter @app/frontend test:watch
pnpm --filter @app/backend test:watch
```

## Architecture

```
apps/
  frontend/    # @app/frontend — Next.js 14 App Router, port 3000
  backend/     # @app/backend  — NestJS + tRPC, port 4000, prefix /api/v1
packages/
  shared/      # @repo/shared  — Zod schemas, types, constants, utils
  ui/          # Shared UI components
  config/      # Shared Biome, Tailwind, TypeScript configs
```

**Data flow:** Frontend `trpc.*` hooks -> httpBatchLink (credentials: 'include') -> Backend `/trpc` (via trpc-nestjs-adapter) -> `TrpcRouter` -> Service -> Prisma -> PostgreSQL

**Backend modules:** `auth`, `prisma`, `s3`, `health`, `permissions`, `activity`, `settings`, `user-management`, `site`

### tRPC Layers & Context

Three procedure types with increasing auth requirements:

1. **`publicProcedure`** — no auth
2. **`protectedProcedure`** — requires `ctx.user` + `ctx.session` (throws `UNAUTHORIZED` otherwise)
3. **`requireCapability(cap)`** — requires session + siteId header + role + capability check; injects `ctx.siteId` and `ctx.siteRole`

```typescript
// Context shape available in procedures
interface Context {
  prisma: PrismaService;
  permissions: PermissionService;
  user: { id, email, displayName, username } | null;
  session: { id, userId, expiresAt } | null;
}

// Extended context after requireCapability
interface SiteContext extends Context {
  user: NonNullable<Context['user']>;
  session: NonNullable<Context['session']>;
  siteId: string;
  siteRole: Role;
}
```

**All tRPC endpoints live in `TrpcRouter` class** (`trpc/trpc.router.ts`) — no standalone router files. Infrastructure routers: auth, health, settings, userManagement, site — merged into `appRouter`. Add domain routers in the same class.

**Frontend type import:** `import type { AppRouter } from '@app/backend'` (exported from `src/exports.ts`)

### Auth (Lucia v3)

Session-based auth (NOT JWT). Lucia v3 + Prisma adapter.
- Cookie name: `session`, `expires: false` (session cookie), `secure` auto-enabled in production
- Password hashing: bcrypt (cost 10)
- Frontend sends credentials via `httpBatchLink({ credentials: 'include' })`
- Protected routes use `useRequireAuth()` hook and `AuthGuard` component
- Provided via NestJS factory: `LUCIA_PROVIDER` token injects Lucia instance

### Prisma Soft-Delete Middleware

Middleware in `PrismaService` auto-filters `deletedAt: null` on `findFirst`, `findMany`, `count`, `findFirstOrThrow` for models listed in `SOFT_DELETE_MODELS` set (currently: Site, User — add your models there).

**`findUnique` is NOT intercepted** — always use `findFirst` for tenant-scoped lookups or manually add `deletedAt: null`.

## CRITICAL: Multitenancy Rules

**Every data query MUST be scoped to a site.** This is the #1 source of security bugs.

```typescript
// CORRECT — always filter by siteId
const items = await this.prisma.yourModel.findMany({
  where: { siteId: ctx.siteId },
});

// WRONG — leaks data across tenants
const items = await this.prisma.yourModel.findMany();

// CORRECT — findById must verify siteId ownership
async findById(id: string, siteId: string) {
  const item = await this.prisma.yourModel.findFirst({
    where: { id, siteId, deletedAt: null },
  });
  if (!item) throw new TRPCError({ code: 'NOT_FOUND', message: 'Not found' });
  return item;
}

// WRONG — findUnique bypasses soft-delete middleware and has no siteId check
async findById(id: string) {
  return this.prisma.yourModel.findUnique({ where: { id } });
}
```

**Rules:**
- Use `findFirst({ where: { id, siteId } })` instead of `findUnique({ where: { id } })` for tenant-scoped lookups
- Public endpoints that return single items MUST accept `siteId` and filter by it
- The `requireCapability` middleware injects `ctx.siteId` — always use it, never trust client input for siteId
- Omit `siteId` from input schema (`.omit({ siteId: true })`) — it comes from `ctx.siteId`
- Cross-site queries are only allowed for SUPER_ADMIN operations

## Error Handling

### Backend — always use TRPCError

```typescript
import { TRPCError } from '@trpc/server';
import { Prisma } from '@prisma/client';

async create(input: CreateInput, userId: string) {
  try {
    return await this.prisma.yourModel.create({ data: input });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError) {
      if (e.code === 'P2002') throw new TRPCError({ code: 'CONFLICT', message: 'Already exists' });
      if (e.code === 'P2025') throw new TRPCError({ code: 'NOT_FOUND', message: 'Record not found' });
      if (e.code === 'P2003') throw new TRPCError({ code: 'BAD_REQUEST', message: 'Related record not found' });
    }
    throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'Unexpected error' });
  }
}
```

| Situation | TRPCError Code | HTTP |
|-----------|---------------|------|
| Not logged in | `UNAUTHORIZED` | 401 |
| No permission | `FORBIDDEN` | 403 |
| Record not found | `NOT_FOUND` | 404 |
| Duplicate (P2002) | `CONFLICT` | 409 |
| Invalid input | `BAD_REQUEST` | 400 |
| Server error | `INTERNAL_SERVER_ERROR` | 500 |

**NEVER** throw plain `Error()` — always use `TRPCError`. The error formatter flattens Zod validation errors for `BAD_REQUEST` responses.

### Frontend — toast via sonner

```typescript
const mutation = trpc.yourRouter.create.useMutation({
  onSuccess: (data) => { toast.success('Created'); router.push(`/items/${data.id}`); },
  onError: (error) => { toast.error(error.message); },
});
```

## Anti-patterns

| DO NOT | DO INSTEAD | WHY |
|--------|-----------|-----|
| `findUnique({ where: { id } })` for tenant data | `findFirst({ where: { id, siteId, deletedAt: null } })` | Bypasses soft-delete middleware + no tenant check |
| `throw new Error('...')` in services | `throw new TRPCError({ code, message })` | Plain Error becomes 500 with stack trace leak |
| `z.any()` for metadata fields | `z.record(z.string(), z.unknown()).optional()` | Disables all validation |
| Accept `siteId` from client in protected routes | Use `ctx.siteId` from `requireCapability` | Client can fake siteId |
| `class-validator` decorators | Zod schemas with `z.infer<>` | Project standard |
| `React.FC<Props>` | `function Component(props: Props)` | Cleaner, no implicit children |
| `useEffect` + `fetch` for data | `trpc.*.useQuery` / `trpc.*.useMutation` | Type-safe, cached, deduplicated |
| REST endpoints | tRPC procedures | Unless file upload or webhook requires REST |
| ESLint / Prettier | Biome | Project uses Biome for lint + format |

## Performance Rules

**Prisma queries:**
- Use `select` for specific fields, `include` for relations with nested `select`
- NEVER use `include` without `select` on large relations
- Always run `count` in parallel with `findMany`: `Promise.all([findMany, count])`
- Offset pagination for admin UIs; cursor-based for infinite scroll

**Indexes (schema.prisma):**
- Every `siteId` foreign key MUST have `@@index([siteId])`
- `@@index([deletedAt])` on ALL soft-delete models
- Composite indexes for common filters: `@@index([siteId, status])`

**Frontend:**
- Server Components by default (zero JS bundle)
- `'use client'` only for: event handlers, hooks, browser APIs
- `staleTime: 60_000` is set globally — override per-query if needed

## Code Conventions

- **TypeScript only**, no `any` (Biome enforces `noExplicitAny: error`)
- **Biome** for lint/format: 2-space indent, single quotes, semicolons, 100 char width, trailing commas (es5)
- **Zod** for all validation and type derivation (`z.infer<typeof Schema>`)
- **`interface`** for object shapes, **`type`** for unions/intersections
- Props: `interface {ComponentName}Props`, no `React.FC`
- Files: `kebab-case`. Variables: `camelCase`. Classes: `PascalCase`. Constants: `UPPER_SNAKE_CASE`
- NestJS: one feature = one module directory under `modules/`
- Commits: `type(scope): subject` — types: feat, fix, docs, style, refactor, test, chore
- Pre-commit hook (Husky + lint-staged): runs `biome check --write` on staged TS/JS/JSON/CSS files
- Backend path aliases: `@/*`, `@modules/*`, `@prisma/*` (all resolve to `src/`)
- Frontend path alias: `@/*` resolves to `src/`

## Key Dependencies

| Purpose | Library | Notes |
|---------|---------|-------|
| UI | shadcn/ui + Tailwind CSS | `components/ui/` |
| State | Zustand + Immer | `lib/store/` |
| Forms | React Hook Form + Zod | `@hookform/resolvers` |
| API | tRPC v10 + TanStack Query v5 | Type-safe end-to-end |
| Auth | Lucia v3 + Prisma adapter | Session-based, NOT JWT |
| ORM | Prisma 5 | With soft-delete middleware |
| Storage | AWS SDK v3 | MinIO in dev, S3/R2 in prod |
| Testing | Vitest + Testing Library + Playwright | Unit + E2E |
| Toasts | sonner | `toast.success/error/info` |

## Adding a New Feature (end-to-end)

1. **Schema** — add model in `apps/backend/prisma/schema.prisma` (with `siteId`, `deletedAt` if needed)
2. **Migrate** — `pnpm --filter @app/backend db:migrate && pnpm --filter @app/backend db:generate`
3. **Soft-delete** — add model name to `SOFT_DELETE_MODELS` in `prisma.service.ts`
4. **Capabilities** — add to `Capability` type and `ROLE_CAPABILITIES` in `permissions.service.ts`
5. **Shared types** — add Zod schemas to `packages/shared/src/types/` if needed
6. **Service** — create `apps/backend/src/modules/<feature>/<feature>.service.ts`
7. **Module** — create `<feature>.module.ts`, export service
8. **tRPC router** — add router in `TrpcRouter` class, merge in `appRouter`
9. **Register** — import module in `app.module.ts` AND `trpc.module.ts`
10. **Frontend** — consume via `trpc.*` hooks
11. **Tests** — write tests for service and frontend component

## RBAC Capabilities

Infrastructure capabilities included. Add domain-specific capabilities in `permissions.service.ts`.

| Capability | SUPER_ADMIN | ADMIN | EDITOR | AUTHOR | CONTRIBUTOR | SUBSCRIBER |
|-----------|:-:|:-:|:-:|:-:|:-:|:-:|
| settings:manage | x | x | | | | |
| user:manage | x | x | | | | |
| user:manage_admins | x | | | | | |
| site:manage | x | x | | | | |
| site:manage_all | x | | | | | |
| activity:view | x | x | x | | | |

## Context Engineering Workflow

4-phase AI workflow. Follow in order — do not skip.

| Phase | Command | Purpose |
|-------|---------|---------|
| 1 | `/research` | Gather facts, identify key files (max 10), trace data flow. **No solutions.** |
| 2 | `/design` | Choose approach, define interfaces, create test plan |
| 3 | `/plan` | Decompose into 2-8 phases, each <=200 LOC |
| 4 | `/implement` | Execute one phase at a time, verify after each |

**Shortcuts:** `/new-feature` (full 4-phase), `/fix-bug` (reproduce->test->fix), `/refactor` (baseline->tests->refactor)

**Quality gate:** `/quality-gate` — type-check + lint + test + build. All must pass.

**Rules:** One phase at a time. One commit per phase. Max 10 key files per research. <=200 LOC per implementation phase. FAIL = stop.

### Iteration Tracking

All workflow outputs persist to `docs/iterations/` so context survives across conversations.

```
docs/iterations/
  _index.md                        # chronological table of all iterations
  _templates/                      # templates for _meta.md and implementation-log.md
  NNN-slug-name/                   # e.g., 001-add-user-profiles
    _meta.md                       # type, status, dates, phase checklist
    research.md                    # Phase 1 output
    design.md                      # Phase 2 output (features only)
    plan.md                        # Phase 3 output (features only)
    implementation-log.md          # Phase 4 output (appended per phase)
```

- `/new-feature`, `/fix-bug`, `/refactor` automatically create the iteration folder
- Bug fixes and refactors only produce `research.md` + `implementation-log.md` (no design/plan)
- To resume in a new conversation, read `docs/iterations/NNN-slug/_meta.md` for phase status

### Multi-Agent Roles

See `.claude/AGENTS.md` for full specifications.

| Phase | Agent | Writes | Hard Rule |
|-------|-------|--------|-----------|
| 1 | Research Analyst | `research.md` | No solutions — facts only |
| 2 | Design Architect | `design.md` | Every change traces to research |
| 3 | Planner | `plan.md` | Max 200 LOC per phase |
| 4 | Builder | `implementation-log.md` | No scope creep — escalate if plan is wrong |

**Data bus:** `research.md` -> `design.md` -> `plan.md` -> `implementation-log.md`

## Environment

Copy `.env.example` to `.env`. Docker compose: PostgreSQL (5432), Redis (6379), MinIO (9000/9001). Backend port 4000, frontend port 3000. CORS origins configured via `CORS_ORIGINS` env var.

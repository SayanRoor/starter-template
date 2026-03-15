# AI Context — Detailed Reference

> **Primary source of truth:** [`.claude/CLAUDE.md`](../.claude/CLAUDE.md)
> This file provides deeper context: module descriptions, data flow traces, tech debt, and glossary.

## Where to Put Things

### Frontend (`apps/frontend/src/`)

| What | Where | Notes |
|------|-------|-------|
| Page | `app/<route>/page.tsx` | Server Component by default |
| Layout | `app/<route>/layout.tsx` | Server Component |
| UI component | `components/ui/` | shadcn/ui, reusable primitives |
| Feature component | `components/<feature>/` | `'use client'` only if interactive |
| Zustand store | `lib/store/<name>.ts` | With Immer middleware |
| tRPC client | `lib/trpc.ts` | Already configured, do NOT modify |
| Utilities | `lib/utils.ts` | `cn()` helper exists |
| Unit tests | `src/**/*.test.tsx` | Co-located with source |
| E2E tests | `tests/` | Playwright |

### Backend (`apps/backend/src/`)

| What | Where | Notes |
|------|-------|-------|
| Feature module | `modules/<feature>/` | module + service + (optional controller) |
| tRPC endpoints | `trpc/trpc.router.ts` | Add to `TrpcRouter` class ONLY |
| tRPC middleware | `trpc/trpc.service.ts` | Procedures and context |
| Prisma schema | `prisma/schema.prisma` | Run `db:migrate` + `db:generate` after changes |
| Seed data | `prisma/seed.ts` | `pnpm --filter @app/backend db:seed` |
| Unit tests | `src/**/*.spec.ts` | Co-located with source |

### Shared (`packages/shared/src/`)

| What | Where | Notes |
|------|-------|-------|
| Zod schemas | `types/index.ts` | Shared validation: frontend + backend |
| Constants | `constants/index.ts` | Roles, statuses, limits |
| Utilities | `utils/index.ts` | slug, formatBytes, etc. |

## Backend Modules — What Each Does

### Core Infrastructure

| Module | Key Files | Purpose |
|--------|-----------|---------|
| `prisma` | `prisma.service.ts` | Global PrismaClient with soft-delete middleware. Middleware intercepts `findFirst`, `findMany`, `count` to add `deletedAt: null`. Has `softDelete(model, id)` method. **NOTE:** `findUnique` is NOT intercepted — use `findFirst` for soft-deletable models. |
| `auth` | `auth.service.ts`, `lucia.ts` | Lucia v3 session auth with `@node-rs/bcrypt`. `signUp`, `signIn`, `validateSession`, `invalidateSession`. Sessions stored in DB via Prisma adapter. |
| `permissions` | `permissions.service.ts` | Capability-based RBAC. `hasCapability(role, cap)` checks a static map. `requireCapability(userId, siteId, cap)` fetches role and checks. Add domain-specific capabilities to the `Capability` type. |
| `activity` | `activity.service.ts` | Audit log. `log({ action, entity, entityId, userId, changes })`. Every CUD operation should call this. |
| `s3` | `s3.service.ts` | AWS SDK v3 wrapper. MinIO in dev (localhost:9000), S3/R2 in prod. Upload, getSignedUrl, delete. |
| `health` | `health.service.ts` | DB connectivity check. Exposed via tRPC `health.check` and `health.system`. |
| `settings` | `settings.service.ts` | Key-value settings per site, autoload flag. |
| `user-management` | `user-management.service.ts` | Manage users within a site: list, assign role, remove. |
| `site` | `site.service.ts` | Multisite management: create, list, update, delete sites. |

## Data Flow Traces

### Authenticated mutation (e.g., update settings)

```
1. Frontend: trpc.settings.set.mutate({ key: 'theme', value: 'dark' })
2. httpBatchLink adds cookies -> POST /trpc/settings.set
3. NestJS middleware extracts session cookie -> calls lucia.validateSession()
4. TrpcService context creator: ctx = { prisma, permissions, user, session }
5. requireCapability('settings:manage') middleware:
   a. Checks ctx.user exists (UNAUTHORIZED if not)
   b. Reads siteId from input
   c. Queries UserSite for role (FORBIDDEN if no access)
   d. Checks hasCapability(role, 'settings:manage') (FORBIDDEN if no cap)
   e. Injects ctx.siteId and ctx.siteRole
6. Router: calls settingsService.set({ ...input, siteId: ctx.siteId }, ctx.user.id)
7. Service: upserts setting via Prisma, logs activity
8. Response flows back through tRPC -> React Query cache -> UI update
```

### Public query (e.g., get site by slug)

```
1. Frontend: trpc.site.getBySlug.useQuery({ slug: 'my-site' })
2. httpBatchLink -> GET /trpc/site.getBySlug?input=...
3. publicProcedure — no auth check
4. Router: calls siteService.findBySlug(slug)
5. Service: findFirst({ where: { slug, deletedAt: null } })
6. Returns site data
```

## Glossary

| Term | Meaning |
|------|---------|
| **Site** | A tenant in the multisite system. All content belongs to a Site. |
| **UserSite** | Junction table: User + Site + Role. A user can have different roles on different sites. |
| **Capability** | A specific permission like `settings:manage`, `user:manage`. Mapped to roles in `permissions.service.ts`. |
| **Role** | SUPER_ADMIN > ADMIN > EDITOR > AUTHOR > CONTRIBUTOR > SUBSCRIBER |
| **Soft-delete** | Records have `deletedAt` timestamp. Prisma middleware filters them on read. `findUnique` is NOT filtered. |
| **Activity** | Audit log entry: who did what to which entity, with before/after changes |
| **requireCapability** | tRPC middleware that chains: auth check -> siteId extraction -> role lookup -> capability check |

## Iteration Tracking

Workflow outputs are persisted to `docs/iterations/` so AI context survives across conversations. Each task (feature, bug fix, refactor) gets a numbered folder with markdown files per workflow phase.

### Recovering Context

When starting a new conversation to continue previous work:

1. Read `docs/iterations/_index.md` to find the iteration
2. Read `docs/iterations/NNN-slug/_meta.md` to see which phases are complete
3. Read the completed phase files (`research.md`, `design.md`, `plan.md`) for full context
4. Resume from the next unchecked phase

### File Reference

| File | Purpose |
|------|---------|
| `_index.md` | Chronological table of all iterations (newest first) |
| `_meta.md` | Type, status, dates, phase checklist for one iteration |
| `research.md` | Phase 1 output — key files, data flow, constraints |
| `design.md` | Phase 2 output — approach, interfaces, test plan (features only) |
| `plan.md` | Phase 3 output — ordered phases with acceptance criteria (features only) |
| `implementation-log.md` | Phase 4 output — changes, checks, criteria (appended per phase) |
| `_templates/` | Templates for `_meta.md` and `implementation-log.md` |

## Scaffolding Commands

| Command | Purpose |
|---------|---------|
| `/create-api-endpoint` | New NestJS module with tRPC router |
| `/create-component` | React component (Server/Client) |
| `/create-migration` | Prisma migration |
| `/create-tests` | Tests for a file |
| `/lint-and-fix` | Run Biome and fix issues |

## Workflow Commands

| Command | Purpose |
|---------|---------|
| `/research` | Phase 1: Gather facts (max 10 files, no solutions) |
| `/design` | Phase 2: Design approach, define interfaces |
| `/plan` | Phase 3: Break into <=200 LOC phases |
| `/implement` | Phase 4: Execute one phase, verify |
| `/new-feature` | Full 4-phase feature workflow |
| `/fix-bug` | Reproduce -> failing test -> fix -> verify |
| `/refactor` | Baseline -> ensure tests -> refactor -> verify |
| `/quality-gate` | type-check + lint + test + build |

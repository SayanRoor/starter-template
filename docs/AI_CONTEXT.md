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
| `permissions` | `permissions.service.ts` | Capability-based RBAC. `hasCapability(role, cap)` checks a static map. `requireCapability(userId, siteId, cap)` fetches role and checks. 21 capabilities, 6 roles. |
| `activity` | `activity.service.ts` | Audit log. `log({ action, entity, entityId, userId, changes })`. Every CUD operation should call this. |
| `s3` | `s3.service.ts` | AWS SDK v3 wrapper. MinIO in dev (localhost:9000), S3/R2 in prod. Upload, getSignedUrl, delete. |
| `health` | `health.service.ts` | DB connectivity check. Exposed via tRPC `health.check` and `health.system`. |

### Feature Modules

| Module | Key Endpoints | Notes |
|--------|--------------|-------|
| `post` | create, list, getById, update, publish, delete, restore | Soft-delete, auto-slug, revisions on update, activity log |
| `taxonomy` | create, list, update, delete, assignToPost, removeFromPost | Categories + tags, hierarchical (parentId) |
| `media` | list, getById, update, delete | Upload is REST (not tRPC). Soft-delete. |
| `comment` | create, list, moderate, delete, getThreaded | Threaded (parentId), moderation workflow |
| `menu` | create, list, getBySlug, update, delete, addItem, updateItem, deleteItem, reorderItems | Menus + menu items, drag-n-drop ordering |
| `settings` | get, getAll, set, delete | Key-value per site, autoload flag |
| `user-management` | listSiteUsers, assignRole, removeFromSite | Manage users within a site |
| `site` | create, list, getById, getBySlug, update, delete, getUserSites | Multisite management |

## Data Flow Traces

### Authenticated mutation (e.g., create post)

```
1. Frontend: trpc.post.create.mutate({ title: '...', content: '...' })
2. httpBatchLink adds cookies → POST /trpc/post.create
3. NestJS middleware extracts session cookie → calls lucia.validateSession()
4. TrpcService context creator: ctx = { prisma, permissions, user, session }
5. requireCapability('post:create') middleware:
   a. Checks ctx.user exists (UNAUTHORIZED if not)
   b. Reads siteId from input
   c. Queries UserSite for role (FORBIDDEN if no access)
   d. Checks hasCapability(role, 'post:create') (FORBIDDEN if no cap)
   e. Injects ctx.siteId and ctx.siteRole
6. Router: calls postService.create({ ...input, siteId: ctx.siteId }, ctx.user.id)
7. Service: generates slug, creates post via Prisma, logs activity
8. Response flows back through tRPC → React Query cache → UI update
```

### Public query (e.g., get post by ID)

```
1. Frontend: trpc.post.getById.useQuery({ id: 'xxx', siteId: 'yyy' })
2. httpBatchLink → GET /trpc/post.getById?input=...
3. publicProcedure — no auth check
4. Router: calls postService.findById(id, siteId)
5. Service: findFirst({ where: { id, siteId, deletedAt: null } })
6. Returns post with author and terms included
```

## Known Tech Debt

| # | Issue | Location | Impact | Fix |
|---|-------|----------|--------|-----|
| 1 | Public endpoints don't filter by siteId | `trpc.router.ts:119-123, 205-209, 222-225, 280-284` | Data leak across tenants | Add siteId to input + where clause |
| 2 | `findUnique` bypasses soft-delete middleware | All `findById` methods | Deleted records accessible | Use `findFirst` with `deletedAt: null` |
| 3 | AuthService throws `Error` not `TRPCError` | `auth.service.ts:32,45,51` | 500 responses with stack trace | Replace with TRPCError |
| 4 | No auth tRPC router | `trpc.router.ts` | Frontend can't authenticate | Add authRouter with signUp/signIn/signOut |
| 5 | Frontend doesn't send auth cookies | `providers.tsx:29-31` | All requests are anonymous | Add `credentials: 'include'` to fetch |
| 6 | `z.any()` in metadata fields | `post.service.ts:22,39` | No validation on JSON input | Use `z.record(z.string(), z.unknown())` |
| 7 | `post.list` requires `post:create` | `trpc.router.ts:112-114` | Can't read without create perm | Use read-level capability |
| 8 | Seed upsert uses wrong unique key | `seed.ts:57-58` | Duplicate UserSite on re-seed | Use `userId_siteId` compound key |
| 9 | Zero test files | Everywhere | No safety net | Write tests for critical modules |
| 10 | ESLint/Prettier in root deps | `package.json:24-29` | Dead dependencies | Remove, project uses Biome |
| 11 | Missing `@@index([deletedAt])` | Most soft-delete models | Slow queries on large tables | Add index to schema |
| 12 | No env validation | `main.ts` | Undefined vars at runtime | Add Zod env schema |
| 13 | Redis configured but unused | `docker-compose.yml` | Wasted resource | Implement caching or remove |
| 14 | Widget/Redirect models without implementation | `schema.prisma` | Dead schema | Implement or remove |

## Glossary

| Term | Meaning |
|------|---------|
| **Site** | A tenant in the multisite system. All content belongs to a Site. |
| **UserSite** | Junction table: User + Site + Role. A user can have different roles on different sites. |
| **Capability** | A specific permission like `post:create`, `comment:moderate`. Mapped to roles. |
| **Role** | SUPER_ADMIN > ADMIN > EDITOR > AUTHOR > CONTRIBUTOR > SUBSCRIBER |
| **Soft-delete** | Records have `deletedAt` timestamp. Prisma middleware filters them on read. `findUnique` is NOT filtered. |
| **PostType** | POST, PAGE, PRODUCT, EVENT, NEWS, PORTFOLIO, CUSTOM — polymorphic content model |
| **Taxonomy** | CATEGORY (hierarchical), TAG (flat), CUSTOM — linked to posts via PostTerm |
| **PostTerm** | Many-to-many junction: Post <-> Taxonomy |
| **Activity** | Audit log entry: who did what to which entity, with before/after changes |
| **Revision** | Snapshot of post content before update (title, content, excerpt) |
| **requireCapability** | tRPC middleware that chains: auth check -> siteId extraction -> role lookup -> capability check |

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

# CLAUDE.md — AI-First Development Template

> This repo is a **pattern for AI-assisted development**. Every convention exists so that AI produces correct code on the first attempt. Read this file completely before writing any code.

## Project Overview

pnpm monorepo: Next.js 14 frontend + NestJS backend + shared Zod types. PostgreSQL, Redis, MinIO (S3), Docker. Multitenancy CMS with WordPress-like roles.

## Commands

```bash
pnpm dev                                    # both apps (concurrently)
pnpm --filter @app/frontend dev             # frontend only (port 3000)
pnpm --filter @app/backend start:dev        # backend only (port 4000)
pnpm build                                  # build all
pnpm type-check                             # TypeScript check all
pnpm test                                   # Vitest all workspaces
pnpm --filter @app/frontend lint            # biome check (NOT eslint)
pnpm --filter @app/frontend lint:fix        # biome auto-fix
pnpm --filter @app/backend db:migrate       # prisma migrate dev
pnpm --filter @app/backend db:generate      # prisma generate
pnpm --filter @app/backend db:studio        # prisma studio GUI
docker-compose up -d                        # PostgreSQL + Redis + MinIO
```

## Architecture

```
apps/
  frontend/    # @app/frontend — Next.js 14 App Router, port 3000
  backend/     # @app/backend  — NestJS + tRPC, port 4000, prefix /api/v1
packages/
  shared/      # @repo/shared  — Zod schemas, types, constants, utils
```

**Data flow:** Frontend `trpc.*` hooks -> httpBatchLink -> Backend `/trpc` -> `TrpcRouter` -> Service -> Prisma -> PostgreSQL

**Backend modules:** `auth`, `post`, `taxonomy`, `media`, `comment`, `menu`, `settings`, `user-management`, `site`, `permissions`, `activity`, `prisma`, `s3`, `health`

**tRPC layers:** `publicProcedure` (no auth) -> `protectedProcedure` (requires session) -> `requireCapability(cap)` (requires session + siteId + role + capability)

## CRITICAL: Multitenancy Rules

**Every data query MUST be scoped to a site.** This is the #1 source of security bugs.

```typescript
// CORRECT — always filter by siteId
const posts = await this.prisma.post.findMany({
  where: { siteId: ctx.siteId, status: PostStatus.PUBLISHED },
});

// WRONG — leaks data across tenants
const posts = await this.prisma.post.findMany({
  where: { status: PostStatus.PUBLISHED },
});

// CORRECT — findById must verify siteId ownership
async findById(id: string, siteId: string) {
  const post = await this.prisma.post.findFirst({
    where: { id, siteId, deletedAt: null },
  });
  if (!post) throw new TRPCError({ code: 'NOT_FOUND', message: 'Post not found' });
  return post;
}

// WRONG — findUnique bypasses soft-delete middleware and has no siteId check
async findById(id: string) {
  return this.prisma.post.findUnique({ where: { id } });
}
```

**Rules:**
- Use `findFirst({ where: { id, siteId } })` instead of `findUnique({ where: { id } })` for tenant-scoped lookups
- `findUnique` does NOT pass through Prisma soft-delete middleware — always add `deletedAt: null` manually or use `findFirst`
- Public endpoints that return single items MUST accept `siteId` and filter by it
- The `requireCapability` middleware injects `ctx.siteId` — always use it, never trust client input for siteId
- Cross-site queries are only allowed for SUPER_ADMIN operations

## Error Handling Patterns

### Backend (tRPC procedures)

```typescript
import { TRPCError } from '@trpc/server';
import { Prisma } from '@prisma/client';

// Service method pattern
async create(input: CreateInput, userId: string) {
  try {
    return await this.prisma.post.create({ data: input });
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

**TRPCError code mapping:**
| Situation | Code | HTTP |
|-----------|------|------|
| Not logged in | `UNAUTHORIZED` | 401 |
| No permission | `FORBIDDEN` | 403 |
| Record not found | `NOT_FOUND` | 404 |
| Duplicate (P2002) | `CONFLICT` | 409 |
| Invalid input | `BAD_REQUEST` | 400 |
| Server error | `INTERNAL_SERVER_ERROR` | 500 |

**NEVER** throw plain `Error()` — always use `TRPCError` so the frontend gets structured error responses.

### Frontend (React)

```typescript
import { toast } from 'sonner';

// Mutation with error handling
const createPost = trpc.post.create.useMutation({
  onSuccess: (data) => {
    toast.success('Post created');
    router.push(`/posts/${data.id}`);
  },
  onError: (error) => {
    toast.error(error.message);
  },
});
```

## Code Examples (from this project)

### 1. tRPC endpoint with validation (in TrpcRouter class)

```typescript
// trpc.router.ts — inside TrpcRouter class
postRouter = this.trpc.router({
  create: this.trpc
    .requireCapability('post:create')                    // auth + siteId + role check
    .input(CreatePostInput.omit({ siteId: true }))       // siteId comes from context, not client
    .mutation(async ({ ctx, input }) => {
      return this.postService.create(
        { ...input, siteId: ctx.siteId },                // inject siteId from verified context
        ctx.user.id,
      );
    }),
});
```

### 2. NestJS service with Prisma

```typescript
// modules/post/post.service.ts
@Injectable()
export class PostService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activity: ActivityService,
  ) {}

  async create(input: z.infer<typeof CreatePostInput>, authorId: string) {
    const slug = await this.generateUniqueSlug(input.title, input.siteId, input.type);
    const post = await this.prisma.post.create({
      data: { ...input, slug, authorId },
      include: { author: { select: { id: true, email: true, displayName: true } } },
    });
    await this.activity.log({ action: 'create', entity: 'Post', entityId: post.id, userId: authorId });
    return post;
  }
}
```

### 3. Frontend tRPC hook

```typescript
'use client';
import { trpc } from '@/lib/trpc';

export function PostList({ siteId }: { siteId: string }) {
  const { data, isLoading } = trpc.post.list.useQuery({ siteId, page: 1, pageSize: 20 });

  if (isLoading) return <Skeleton />;
  return data?.data.map((post) => <PostCard key={post.id} post={post} />);
}
```

## Anti-patterns

| DO NOT | DO INSTEAD | WHY |
|--------|-----------|-----|
| `findUnique({ where: { id } })` for tenant data | `findFirst({ where: { id, siteId, deletedAt: null } })` | findUnique bypasses soft-delete middleware and has no tenant check |
| `throw new Error('...')` in services | `throw new TRPCError({ code: '...', message: '...' })` | Plain Error becomes 500 with stack trace leak |
| `z.any()` for metadata fields | `z.record(z.string(), z.unknown()).optional()` | z.any() disables all validation |
| Accept `siteId` from client in protected routes | Use `ctx.siteId` from `requireCapability` middleware | Client can fake siteId to access other tenants |
| `class-validator` decorators | Zod schemas with `z.infer<>` | Project standard; single validation library |
| `React.FC<Props>` | `function Component(props: Props)` | Cleaner, no implicit children |
| `useEffect` + `fetch` for data | `trpc.*.useQuery` / `trpc.*.useMutation` | Type-safe, cached, deduplicated |
| REST endpoints | tRPC procedures | Unless file upload or webhook requires REST |
| ESLint / Prettier | Biome | Project uses Biome for lint + format |
| `console.log` in production code | Remove or use proper logger | Biome warns on console usage |

## Performance Rules

**Prisma queries:**
- Use `select` when you need specific fields: `select: { id: true, title: true, slug: true }`
- Use `include` when you need relations: `include: { author: { select: { id: true, displayName: true } } }`
- NEVER use `include` without `select` on large relations — fetches ALL columns
- Paginate with offset for admin UIs: `skip: (page - 1) * pageSize, take: pageSize`
- Use cursor-based pagination for infinite scroll: `cursor: { id: lastId }, take: pageSize`
- Always run `count` in parallel with `findMany`: `Promise.all([findMany, count])`

**Indexes (schema.prisma):**
- Every `siteId` foreign key MUST have `@@index([siteId])`
- Add `@@index([deletedAt])` on ALL models with soft-delete
- Composite indexes for common filters: `@@index([siteId, status])`, `@@index([siteId, type])`
- Full-text search: use `previewFeatures = ["fullTextSearch"]` (already enabled)

**Frontend:**
- Server Components by default (zero JS bundle)
- `'use client'` only for: event handlers, hooks, browser APIs
- Use `next/dynamic` for heavy client components
- `staleTime: 60_000` is set globally — override per-query if needed

## Code Conventions

- **TypeScript only**, no `any` (Biome enforces `noExplicitAny: error`)
- **Biome** for lint/format: 2-space indent, single quotes, semicolons, 100 char width, trailing commas (es5)
- **Zod** for all validation and type derivation (`z.infer<typeof Schema>`)
- **tRPC** for all frontend-backend API communication
- **`interface`** for object shapes, **`type`** for unions/intersections
- Props: `interface {ComponentName}Props`, no `React.FC`
- Files: `kebab-case`. Variables: `camelCase`. Classes: `PascalCase`. Constants: `UPPER_SNAKE_CASE`
- NestJS: one feature = one module directory under `modules/`
- Commits: `type(scope): subject` — types: feat, fix, docs, style, refactor, test, chore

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

## Feature Workflow

When adding a new feature end-to-end:

1. **Schema** — add/update model in `apps/backend/prisma/schema.prisma`
2. **Migrate** — `pnpm --filter @app/backend db:migrate && pnpm --filter @app/backend db:generate`
3. **Shared types** — add Zod schemas to `packages/shared/src/types/` if needed
4. **Service** — create `apps/backend/src/modules/<feature>/<feature>.service.ts` with Zod input schemas
5. **Module** — create `<feature>.module.ts`, export service
6. **tRPC router** — add router in `TrpcRouter` class, merge in `appRouter`
7. **Register** — import module in `app.module.ts` AND `trpc.module.ts`
8. **Frontend** — consume via `trpc.*` hooks
9. **Tests** — write tests for service and frontend component

**tRPC endpoint rules:**
- All endpoints live in `TrpcRouter` class (`trpc/trpc.router.ts`) — no standalone router files
- Use `this.trpc.requireCapability('...')` for site-scoped operations
- Omit `siteId` from input schema (`.omit({ siteId: true })`) — it comes from `ctx.siteId`
- Delegate business logic to service — router is thin

## RBAC Capabilities

| Capability | SUPER_ADMIN | ADMIN | EDITOR | AUTHOR | CONTRIBUTOR | SUBSCRIBER |
|-----------|:-:|:-:|:-:|:-:|:-:|:-:|
| post:create | x | x | x | x | x | |
| post:edit_own | x | x | x | x | x | |
| post:edit_any | x | x | x | | | |
| post:publish | x | x | x | x | | |
| post:delete_own | x | x | x | x | | |
| post:delete_any | x | x | x | | | |
| taxonomy:manage | x | x | x | | | |
| media:upload | x | x | x | x | x | |
| media:manage_any | x | x | x | | | |
| comment:create | x | x | x | x | x | x |
| comment:moderate | x | x | x | | | |
| menu:manage | x | x | | | | |
| settings:manage | x | x | | | | |
| user:manage | x | x | | | | |
| site:manage | x | x | | | | |
| site:manage_all | x | | | | | |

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

## Environment

Copy `.env.example` to `.env`. Docker compose: PostgreSQL (5432), Redis (6379), MinIO (9000/9001). Backend port 4000, frontend port 3000.

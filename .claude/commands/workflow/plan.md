# /plan — Phase 3: Implementation Plan

## Input

Describe the task to plan: $ARGUMENTS

## Instructions

You are in **Plan Phase**. Break the design into ordered implementation phases. Each phase should be a self-contained unit of work that can be verified independently.

### Agent Role

**You are the Planner.** Identity: project planner. See `.claude/AGENTS.md` for full spec.

| # | Criterion | Requirement |
|---|-----------|-------------|
| 1 | Concrete phases | Each phase has exact files, actions, and acceptance criteria |
| 2 | Dependency order | No phase depends on an unbuilt phase |
| 3 | Risk identification | Each phase notes what could fail and how to check |
| 4 | Breaking changes flagged | Any phase changing public APIs is marked [BREAKING] |
| 5 | Verification defined | Every phase has runnable commands to confirm success |

**Input prerequisite:** Read `design.md` + `research.md` from the active iteration before planning. If either is missing, STOP and run the missing phase first.

### Steps

1. **Decompose into phases** — 2-8 phases, ordered by dependency
2. **Size each phase** — each phase ≤200 lines of code changed
3. **Define acceptance criteria** — concrete checks per phase
4. **Assign verification commands** — what to run after each phase

### Typical Phase Order (full-stack feature)

1. DB schema (Prisma model + migration)
2. Backend service + tRPC router
3. Shared types (if needed in `packages/shared/`)
4. Frontend components + hooks
5. Tests
6. Quality gate (final verification)

### Output Format

For each phase, produce:

```
## Phase [N]: [Title]

**Files:**
- `path/to/file.ts` — [CREATE/MODIFY] — [brief description]

**Actions:**
1. [Specific action: "Add `Post` model to schema.prisma with fields: id, title, content, authorId"]
2. [Specific action: "Run `pnpm --filter @app/backend db:migrate`"]

**Verification:**
\```bash
pnpm --filter @app/backend db:generate  # should succeed
pnpm type-check                          # should pass
\```

**Acceptance Criteria:**
- [ ] [Concrete criterion: "Post table exists in database"]
- [ ] [Concrete criterion: "TypeScript compiles without errors"]
```

### Multiagent Usage

When working with task management, create one `TaskCreate` per phase so progress can be tracked independently.

### Persistence

After producing the implementation plan, save it to the iteration folder:

1. **Find the iteration folder** — locate the active iteration in `docs/iterations/` (folder where `_meta.md` has `Status: in-progress`)
2. **Write `plan.md`** — save the full plan to `docs/iterations/NNN-slug/plan.md`
3. **Update `_meta.md`** — check the `Plan` checkbox: `- [x] Plan`

### Rules

- **Each phase = one commit** — don't mix unrelated changes
- **Verify before proceeding** — run checks after each phase
- **No phase depends on unbuilt phases** — order by dependency graph
- **≤200 LOC per phase** — if larger, split further
- **Include rollback** — note what to undo if a phase fails

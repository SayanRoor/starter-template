# /new-feature — Full Feature Workflow

## Input

Describe the feature: $ARGUMENTS

## Instructions

Orchestrates the full 4-phase workflow for building a new feature. Each phase must complete before the next.

### Agent Roles

| Phase | Agent | Reads | Writes |
|-------|-------|-------|--------|
| 1. Research | Research Analyst | source files, CLAUDE.md | `research.md` |
| 2. Design | Design Architect | `research.md`, CLAUDE.md | `design.md` |
| 3. Plan | Planner | `design.md`, `research.md` | `plan.md` |
| 4. Implement | Builder | `plan.md`, `design.md` | `implementation-log.md` |

See `.claude/AGENTS.md` for full agent specifications.

---

### Iteration Setup

Before starting any phase, create a persistent iteration folder:

1. **Scan for next number** — read `docs/iterations/`, find the highest `NNN-*` folder prefix, increment by 1 (start at `001` if none exist)
2. **Generate slug** — kebab-case from `$ARGUMENTS`, max 50 characters (e.g., `001-add-user-profiles`)
3. **Create folder** — `docs/iterations/NNN-slug/`
4. **Create `_meta.md`** — copy from `docs/iterations/_templates/meta-template.md`, fill in:
   - Type: `feature`
   - Status: `in-progress`
   - Started: today's date
   - Description: `$ARGUMENTS`
5. **Update `_index.md`** — add a new row at the top of the table in `docs/iterations/_index.md`:
   ```
   | NNN | slug | feature | in-progress | YYYY-MM-DD | — |
   ```

---

### Phase 1: Research

Run the research phase for the feature area.

**Focus on:**
- What currently exists in the area where the feature will live
- Which modules/components will be affected
- What database models need to change
- What auth/permission requirements exist

**Output:** Research report (see `/research` format)

**Gate:** Research is complete when you have ≤10 key files identified and all open questions resolved.

> **Handoff:** Research Analyst writes `research.md`. Design Architect reads it before starting Phase 2.

---

### Phase 2: Design

Design the feature using research findings.

**Feature-specific guidance:**
- **Database changes?** → design Prisma model first
- **New tRPC endpoints?** → add to `TrpcRouter` class directly, don't create standalone files
- **New frontend page?** → Server Component by default, `'use client'` only where needed
- **Shared types?** → put in `packages/shared/` with Zod schemas
- **Forms?** → React Hook Form + Zod resolver

**Output:** Design document (see `/design` format)

**Gate:** Design is complete when changes table, interfaces, and test plan are defined.

> **Handoff:** Design Architect writes `design.md`. Planner reads it before starting Phase 3.

---

### Phase 3: Plan

Break the design into implementation phases.

**Typical order for full-stack features:**
1. Prisma schema + migration + generate
2. Backend service + tRPC router endpoints
3. Shared types/schemas (if applicable)
4. Frontend page/components + tRPC hooks
5. Tests (unit + integration)
6. Quality gate

**Output:** Phased plan (see `/plan` format)

**Gate:** Plan is complete when each phase has files, actions, verification commands, and acceptance criteria.

> **Handoff:** Planner writes `plan.md`. Builder reads it before starting Phase 4.

---

### Phase 4: Implement

Execute each phase from the plan sequentially.

**Per phase:**
1. Implement the changes
2. Run auto-checks (type-check, lint, test)
3. Verify acceptance criteria
4. Commit: `feat(scope): description`

**After all phases:** Run `/quality-gate` for final verification.

**Output:** Implementation summary per phase (see `/implement` format)

---

### Completion

After all phases pass and the quality gate succeeds:

1. **Update `_meta.md`** — set `Status: completed`, fill in `Completed: YYYY-MM-DD`
2. **Update `_index.md`** — change the row's status to `completed` and fill in the completed date

---

## Rules

- **Follow the phases in order** — do not skip ahead
- **Stop if blocked** — if a phase reveals a problem, go back to design
- **One commit per phase** — conventional commit format
- **Quality gate at the end** — all checks must pass

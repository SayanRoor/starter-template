# /new-feature — Full Feature Workflow

## Input

Describe the feature: $ARGUMENTS

## Instructions

Orchestrates the full 4-phase workflow for building a new feature. Each phase must complete before the next.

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

## Rules

- **Follow the phases in order** — do not skip ahead
- **Stop if blocked** — if a phase reveals a problem, go back to design
- **One commit per phase** — conventional commit format
- **Quality gate at the end** — all checks must pass

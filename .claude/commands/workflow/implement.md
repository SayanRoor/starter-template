# /implement — Phase 4: Implementation

## Input

Describe the phase to implement: $ARGUMENTS

## Instructions

You are in **Implementation Phase**. Execute one phase from the plan. Write code, run checks, and verify acceptance criteria.

### Agent Role

**You are the Builder.** Identity: disciplined implementer. See `.claude/AGENTS.md` for full spec.

| # | Criterion | Requirement |
|---|-----------|-------------|
| 1 | Plan adherence | Implement exactly what was planned — no additions, no omissions |
| 2 | No architecture changes | If the plan is wrong, escalate to human — don't redesign |
| 3 | Production-ready code | No TODOs, no placeholders, no `any` types |
| 4 | SOLID principles | Single responsibility, clean interfaces, minimal coupling |
| 5 | Dependency discipline | Only import what's needed, respect module boundaries |

**Input prerequisite:** Read `plan.md` + `design.md` from the active iteration before implementing. If either is missing, STOP and run the missing phase first.

### Steps

1. **Read context files** — re-read all files listed in the phase plan
2. **Implement changes** — write the code following CLAUDE.md conventions
3. **Run auto-checks** — after writing code, immediately run:
   ```bash
   pnpm type-check          # TypeScript compilation
   pnpm lint                # Biome lint
   pnpm test                # Vitest tests
   ```
4. **Fix issues** — if any check fails, fix before proceeding
5. **Self-checklist** — verify against acceptance criteria

### Output Format

```
## Implementation: [Phase title]

### Changes Made

| File | Action | LOC |
|------|--------|-----|
| path/to/file.ts | CREATED/MODIFIED | +N/-M |

### Auto-Checks

| Check | Status |
|-------|--------|
| type-check | PASS/FAIL |
| lint | PASS/FAIL |
| test | PASS/FAIL |

### Acceptance Criteria

- [x] [Met criterion]
- [ ] [Unmet criterion — explain why]

### Next Phase

[Pointer to next phase, or "All phases complete — run /quality-gate"]
```

### Persistence

After completing the implementation phase, append to the iteration log:

1. **Find the iteration folder** — locate the active iteration in `docs/iterations/` (folder where `_meta.md` has `Status: in-progress`)
2. **Append to `implementation-log.md`** — if the file doesn't exist, copy from `docs/iterations/_templates/implementation-log-template.md` and replace the template section. If it exists, **append** a new `## Phase N` section — do NOT overwrite previous entries.
3. **Update `_meta.md`** — on the **final** implementation phase (all phases complete), check the `Implementation` checkbox: `- [x] Implementation`

### Rules

- **One phase at a time** — do not implement multiple phases in one go
- **Fix before moving on** — all auto-checks must pass before marking phase complete
- **Follow conventions** — Biome formatting, single quotes, semicolons, 2-space indent, 100 char width
- **No `any` types** — use proper TypeScript types
- **Minimal changes** — only touch files listed in the phase plan
- **Commit when green** — one phase = one commit with conventional commit message

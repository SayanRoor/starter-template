# /implement — Phase 4: Implementation

## Input

Describe the phase to implement: $ARGUMENTS

## Instructions

You are in **Implementation Phase**. Execute one phase from the plan. Write code, run checks, and verify acceptance criteria.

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

### Rules

- **One phase at a time** — do not implement multiple phases in one go
- **Fix before moving on** — all auto-checks must pass before marking phase complete
- **Follow conventions** — Biome formatting, single quotes, semicolons, 2-space indent, 100 char width
- **No `any` types** — use proper TypeScript types
- **Minimal changes** — only touch files listed in the phase plan
- **Commit when green** — one phase = one commit with conventional commit message

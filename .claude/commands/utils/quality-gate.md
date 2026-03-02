# /quality-gate — Run All Quality Checks

## Input

Scope (optional): $ARGUMENTS

Default scope: all. Options: `all`, `frontend`, `backend`.

## Instructions

Run all quality checks and report pass/fail status. This is the final gate before merging or proceeding to the next workflow phase.

### Checks

Run each check sequentially. Record the result of each.

#### 1. TypeScript Compilation
```bash
pnpm type-check
```

#### 2. Lint (Biome)
```bash
pnpm lint
```

#### 3. Tests (Vitest)
```bash
pnpm test
```

#### 4. Build
```bash
pnpm build
```

### Scoped Checks

If scope is `frontend`:
```bash
pnpm --filter @app/frontend type-check
pnpm --filter @app/frontend lint
pnpm --filter @app/frontend test
pnpm --filter @app/frontend build
```

If scope is `backend`:
```bash
pnpm --filter @app/backend type-check
pnpm --filter @app/backend lint
pnpm --filter @app/backend test
pnpm --filter @app/backend build
```

### Output Format

```
## Quality Gate Report

| Check | Status | Details |
|-------|--------|---------|
| TypeScript | PASS/FAIL | [error count or "clean"] |
| Lint | PASS/FAIL | [warning/error count or "clean"] |
| Tests | PASS/FAIL | [X passed, Y failed] |
| Build | PASS/FAIL | [error or "success"] |

**Verdict: PASS / FAIL**
```

### Rules

- **FAIL = at least one check red** — do NOT proceed to next phase
- **Report all failures** — don't stop at the first one, run all checks
- **Include error details** — show the first few errors for failed checks so they can be fixed
- **No auto-fix** — report only, do not run `lint:fix` or modify code

# Workflows

## Getting Started

### Initial Setup

```bash
git clone <repo-url>
cd claudeproj
corepack enable pnpm
pnpm install
cp .env.example .env    # edit with actual values
docker-compose up -d    # PostgreSQL, Redis, MinIO
pnpm --filter @app/backend db:migrate
pnpm --filter @app/backend db:generate
pnpm dev                # frontend :3000, backend :4000
```

## Development Workflows

### New Feature

Use the `/new-feature` command in Claude Code. It orchestrates 4 phases:

1. **Research** — identify key files, trace data flow, note constraints
2. **Design** — choose approach, define interfaces, create test plan
3. **Plan** — decompose into 2-8 phases (each ≤200 LOC)
4. **Implement** — execute one phase at a time, verify after each

Typical full-stack order: DB schema → backend service/router → shared types → frontend components → tests.

### Bug Fix

Use the `/fix-bug` command. Compressed 4-phase workflow:

1. **Reproduce & Research** — find root cause, document `file:line` + reason
2. **Failing test** — write test that proves the bug exists
3. **Fix** — minimal code change, confirm test passes
4. **Verify** — run full quality gate

### Refactor

Use the `/refactor` command. Behavior-preserving workflow:

1. **Baseline** — record current metrics (type-check, lint, tests, build)
2. **Ensure tests exist** — write missing tests BEFORE refactoring
3. **Refactor in small steps** — verify after each step
4. **Verify** — compare before/after metrics

### Quality Gate

Run `/quality-gate` before merging. Checks:

```bash
pnpm type-check    # TypeScript compilation
pnpm lint           # Biome lint
pnpm test           # Vitest tests
pnpm build          # Full build
```

**All checks must pass.** FAIL = fix before proceeding.

## Deploy Flow

```mermaid
graph TD
    A[Feature branch] --> B[PR created]
    B --> C[Code review]
    C --> D{Approved?}
    D -->|No| E[Fix issues]
    E --> C
    D -->|Yes| F[Merge to main]
    F --> G[Auto-deploy to staging]
    G --> H[Smoke tests]
    H --> I{Pass?}
    I -->|No| J[Rollback + hotfix]
    I -->|Yes| K[Create release tag]
    K --> L[Manual approval]
    L --> M[Deploy to production]
```

### Production Deploy

```bash
git tag -a v1.x.x -m "Release v1.x.x"
git push origin v1.x.x
# Approve in GitHub Actions
```

**Pre-deploy checklist:**
- All tests pass
- Staging verified
- DB migrations ready
- Environment variables updated
- Rollback plan prepared

## Conventional Commits

Format: `type(scope): subject`

| Type | Use for |
|------|---------|
| `feat` | New feature |
| `fix` | Bug fix |
| `docs` | Documentation |
| `style` | Formatting (no logic change) |
| `refactor` | Code restructuring |
| `test` | Tests |
| `chore` | Maintenance, deps |
| `perf` | Performance |
| `ci` | CI/CD changes |
| `build` | Build system |
| `revert` | Revert previous commit |

## Branch Naming

- `feature/` — new functionality
- `fix/` — bug fix
- `refactor/` — restructuring
- `docs/` — documentation
- `test/` — tests

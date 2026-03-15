# /refactor — Behavior-Preserving Refactor Workflow

## Input

Describe the refactor target and goal: $ARGUMENTS

## Instructions

Refactoring must be **behavior-preserving**. The code's external behavior should be identical before and after. This workflow ensures safety through tests and metrics.

### Agent Roles

| Phase | Agent | Reads | Writes |
|-------|-------|-------|--------|
| 1. Baseline | Research Analyst | source files, CLAUDE.md | `research.md` |
| 2. Ensure Tests | Builder | `research.md` | test files |
| 3. Refactor | Builder | `research.md`, test files | refactored source |
| 4. Verify | Builder | all changes | `implementation-log.md` |

**Note:** Refactors skip Design Architect and Planner — the Research Analyst hands off directly to the Builder.

See `.claude/AGENTS.md` for full agent specifications.

---

### Iteration Setup

Before starting any phase, create a persistent iteration folder:

1. **Scan for next number** — read `docs/iterations/`, find the highest `NNN-*` folder prefix, increment by 1 (start at `001` if none exist)
2. **Generate slug** — `refactor-` prefix + kebab-case from `$ARGUMENTS`, max 50 characters (e.g., `003-refactor-auth-module`)
3. **Create folder** — `docs/iterations/NNN-slug/`
4. **Create `_meta.md`** — copy from `docs/iterations/_templates/meta-template.md`, fill in:
   - Type: `refactor`
   - Status: `in-progress`
   - Started: today's date
   - Description: `$ARGUMENTS`
   - Phase checklist: only `Research` and `Implementation` apply (remove Design and Plan checkboxes)
5. **Update `_index.md`** — add a new row at the top of the table in `docs/iterations/_index.md`

**Note:** Refactors skip Design and Plan phases — the baseline goes to `research.md`, refactor steps go to `implementation-log.md`.

---

### Phase 1: Baseline

**Goal:** Establish current state before changing anything.

1. **Identify the target** — files/modules to refactor
2. **Check for existing tests** — run them and record results
3. **Record baseline metrics:**
   ```bash
   pnpm type-check    # must pass
   pnpm lint           # record warnings count
   pnpm test           # record pass/fail counts
   ```
4. **Document current structure** — what the code does, how it's organized

> **Handoff:** Research Analyst writes `research.md` with baseline metrics. Builder reads it before ensuring tests exist.

**Output:**
```
## Refactor Baseline

Target: [file(s) or module]
Goal: [readability / DRY / performance / split module]

### Current Structure
[Brief description of how the code is organized]

### Baseline Metrics
| Metric | Value |
|--------|-------|
| Type errors | 0 |
| Lint warnings | N |
| Tests passing | X/Y |
| Build | PASS |
```

---

### Phase 2: Ensure Tests Exist

**Goal:** If tests don't cover the code being refactored, write them FIRST.

1. **Check coverage** — are the functions/components being refactored tested?
2. **Write missing tests** — cover the current behavior before changing it
3. **Run tests** — all must pass against the CURRENT (pre-refactor) code

**Rule:** Do NOT refactor until tests pass. Tests are your safety net.

**Output:**
```
Tests added: [list of new test files]
All tests pass: YES/NO
```

---

### Phase 3: Refactor in Small Steps

**Goal:** Make incremental changes, verifying after each step.

1. **Plan the steps** — break the refactor into small, independent changes
2. **For each step:**
   - Make the change
   - Run `pnpm type-check && pnpm test`
   - If tests fail → revert the step and rethink
   - If tests pass → proceed to next step
3. **Keep changes small** — each step should be easy to review and revert

**Refactor patterns:**
- **Extract function** — pull repeated code into a shared helper
- **Rename** — improve naming for clarity
- **Move** — relocate code to a better module/file
- **Simplify** — reduce nesting, remove dead code, flatten conditionals
- **Split** — break a large file/module into smaller pieces

**Rules:**
- Do NOT change behavior — only structure
- Do NOT add features during refactoring
- Do NOT change public API signatures unless that's the explicit goal
- Follow CLAUDE.md conventions (Biome formatting, naming, etc.)

---

### Phase 4: Verify

**Goal:** Confirm the refactor preserved behavior and improved the codebase.

1. **Run full quality gate:**
   ```bash
   pnpm type-check
   pnpm lint
   pnpm test
   pnpm build
   ```
2. **Compare metrics** — before vs after

**Output:**
```
## Refactor Summary

### Before vs After

| Metric | Before | After |
|--------|--------|-------|
| Type errors | 0 | 0 |
| Lint warnings | N | M |
| Tests passing | X/Y | X/Y |
| Build | PASS | PASS |
| [Goal metric] | [before] | [after] |

### Changes Made
| File | Action | Description |
|------|--------|-------------|
| path/to/file.ts | MODIFIED | [what changed] |

### Goal Achieved
[Did the refactor accomplish its goal? Brief assessment]
```

**Rule:** If ANY test fails or type-check breaks, the refactor is incomplete — fix before finishing.

---

### Completion

After the quality gate passes:

1. **Save baseline** — write the baseline report to `docs/iterations/NNN-slug/research.md`
2. **Save refactor summary** — write the before/after comparison to `docs/iterations/NNN-slug/implementation-log.md`
3. **Update `_meta.md`** — set `Status: completed`, fill in `Completed: YYYY-MM-DD`, check all applicable boxes
4. **Update `_index.md`** — change the row's status to `completed` and fill in the completed date

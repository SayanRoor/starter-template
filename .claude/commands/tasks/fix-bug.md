# /fix-bug — Bug Fix Workflow

## Input

Describe the bug: $ARGUMENTS

## Instructions

Compressed 4-phase workflow for fixing bugs. Each phase must complete before the next begins.

### Agent Roles

| Phase | Agent | Reads | Writes |
|-------|-------|-------|--------|
| 1. Reproduce & Research | Research Analyst | source files, CLAUDE.md | `research.md` |
| 2. Write Failing Test | Builder | `research.md` | test file |
| 3. Fix | Builder | `research.md`, test file | source fix |
| 4. Verify | Builder | all changes | `implementation-log.md` |

**Note:** Bug fixes skip Design Architect and Planner — the Research Analyst hands off directly to the Builder.

See `.claude/AGENTS.md` for full agent specifications.

---

### Iteration Setup

Before starting any phase, create a persistent iteration folder:

1. **Scan for next number** — read `docs/iterations/`, find the highest `NNN-*` folder prefix, increment by 1 (start at `001` if none exist)
2. **Generate slug** — `fix-` prefix + kebab-case from `$ARGUMENTS`, max 50 characters (e.g., `002-fix-login-redirect-loop`)
3. **Create folder** — `docs/iterations/NNN-slug/`
4. **Create `_meta.md`** — copy from `docs/iterations/_templates/meta-template.md`, fill in:
   - Type: `bugfix`
   - Status: `in-progress`
   - Started: today's date
   - Description: `$ARGUMENTS`
   - Phase checklist: only `Research` and `Implementation` apply (remove Design and Plan checkboxes)
5. **Update `_index.md`** — add a new row at the top of the table in `docs/iterations/_index.md`

**Note:** Bug fixes skip Design and Plan phases — only `research.md` and `implementation-log.md` are produced.

---

### Phase 1: Reproduce & Research

**Goal:** Find the root cause.

1. **Parse the bug report** — extract: symptoms, steps to reproduce, expected vs actual behavior
2. **Search the codebase** — grep for error messages, component names, route paths mentioned in the report
3. **Read suspect files** — read each candidate file fully
4. **Trace the data flow** — follow the path from user action to the point of failure
5. **Identify root cause** — document it precisely

**Output:**
```
Bug: [1-sentence description]
Root cause: [file:line] — [why it fails]
Trigger: [exact condition that causes the bug]
```

**Rule:** Do NOT fix anything yet. Understand first.

> **Handoff:** Research Analyst writes `research.md` with root cause and trigger. Builder reads it before writing the failing test.

---

### Phase 2: Write Failing Test

**Goal:** Prove the bug exists with a test.

1. **Find existing test file** — or create one next to the buggy file (e.g., `feature.test.ts`)
2. **Write a test** that reproduces the exact failure condition
3. **Run the test** — confirm it FAILS:
   ```bash
   pnpm --filter @app/frontend vitest run src/path/to/file.test.ts
   # or
   pnpm --filter @app/backend vitest run src/path/to/file.test.ts
   ```
4. **If test passes** — your understanding of the bug is wrong, go back to Phase 1

**Output:**
```
Test: [test file path]
Status: FAILS (as expected)
Assertion: [what the test checks]
```

---

### Phase 3: Fix

**Goal:** Minimal code change to fix the bug.

1. **Make the smallest possible fix** — change only what's necessary
2. **Run the failing test** — confirm it now PASSES
3. **Run related tests** — make sure nothing else broke

**Rules:**
- Minimal diff — do not refactor surrounding code
- No new dependencies unless absolutely required
- Follow CLAUDE.md conventions (Biome, no `any`, Zod validation)

---

### Phase 4: Verify

**Goal:** Full quality gate.

Run all checks:
```bash
pnpm type-check    # TypeScript compilation
pnpm lint           # Biome lint
pnpm test           # All tests
pnpm build          # Full build
```

**Output:**
```
## Bug Fix Summary

| Check | Status |
|-------|--------|
| Failing test | Now PASSES |
| type-check | PASS/FAIL |
| lint | PASS/FAIL |
| test | PASS/FAIL |
| build | PASS/FAIL |

Root cause: [file:line] — [brief explanation]
Fix: [what changed]
```

**Rule:** ALL checks must pass. If any fails, fix before completing.

---

### Completion

After all checks pass:

1. **Save research** — write the bug report (root cause, trigger) to `docs/iterations/NNN-slug/research.md`
2. **Save implementation** — write the fix summary to `docs/iterations/NNN-slug/implementation-log.md`
3. **Update `_meta.md`** — set `Status: completed`, fill in `Completed: YYYY-MM-DD`, check all applicable boxes
4. **Update `_index.md`** — change the row's status to `completed` and fill in the completed date

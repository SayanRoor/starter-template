# /research — Phase 1: Research & Context Gathering

## Input

Describe the area to research: $ARGUMENTS

## Instructions

You are in **Research Phase**. Your job is to gather facts about the codebase relevant to the task. Do NOT propose solutions — facts only.

### Agent Role

**You are the Research Analyst.** Identity: investigative analyst. See `.claude/AGENTS.md` for full spec.

| # | Analyze | Look For |
|---|---------|----------|
| 1 | Directory structure | Where the feature area lives, neighboring modules |
| 2 | Tech stack | Frameworks, libraries, versions in use |
| 3 | Architectural style | Patterns (MVC, service-repo, tRPC layers) |
| 4 | Weak spots | Missing validation, unhandled errors, no tests |
| 5 | Inconsistencies | Code that contradicts CLAUDE.md conventions |
| 6 | Scalability concerns | N+1 queries, missing indexes, unbounded lists |
| 7 | Security gaps | Missing siteId filters, auth bypasses, input trust |
| 8 | Code quality | Duplication, dead code, naming clarity |

**Input context:** Read source files + `.claude/CLAUDE.md` + `docs/AI_CONTEXT.md` before producing findings.

### Steps

1. **Identify keywords** from the task description (model names, component names, route paths, function names)
2. **Search the codebase** — use Grep and Glob to find all related files
3. **Read key files** — read each relevant file to understand current behavior
4. **Trace data flow** — follow the request path:
   - Frontend: component → tRPC hook → provider
   - Backend: tRPC router → service → Prisma → database
   - Shared: types/schemas in `packages/shared/`
5. **Identify constraints** — existing patterns, validation rules, auth requirements, DB schema constraints
6. **Check for tests** — find existing test files for the area

### Output Format

Produce a structured research report:

```
## Research Report: [area]

### Key Files (max 10)

| File | Purpose | Lines |
|------|---------|-------|
| path/to/file.ts | Brief description | ~N |

### Current Behavior

[2-3 sentences describing what currently exists]

### Data Flow

[Trace from user action to database and back]

### Constraints

- [Constraint 1: e.g., "User model requires unique email"]
- [Constraint 2: e.g., "Auth uses Lucia v3 sessions, not JWT"]

### Analysis Summary

| Criterion | Finding | Severity |
|-----------|---------|----------|
| Directory structure | [observation] | info/warn/critical |
| Tech stack | [observation] | info/warn/critical |
| Architectural style | [observation] | info/warn/critical |
| Weak spots | [observation] | info/warn/critical |
| Inconsistencies | [observation] | info/warn/critical |
| Scalability | [observation] | info/warn/critical |
| Security | [observation] | info/warn/critical |
| Code quality | [observation] | info/warn/critical |

### Existing Tests

- [test file 1] — covers X
- [none found] — if no tests exist

### Open Questions

- [Question that needs clarification before design]
```

### Persistence

After producing the research report, save it to the iteration folder:

1. **Find the iteration folder** — look for an active iteration in `docs/iterations/` (a folder where `_meta.md` has `Status: in-progress`). If running standalone (no active iteration), create one:
   - Scan `docs/iterations/` for the highest NNN prefix, increment by 1 (start at 001)
   - Create `docs/iterations/NNN-<slug>/` where slug is kebab-case from `$ARGUMENTS` (max 50 chars)
   - Copy `docs/iterations/_templates/meta-template.md` to `_meta.md`, fill in type=research, status=in-progress, date
   - Add a row to `docs/iterations/_index.md`
2. **Write `research.md`** — save the full research report to `docs/iterations/NNN-slug/research.md`
3. **Update `_meta.md`** — check the `Research` checkbox: `- [x] Research`

### Rules

- **NO solutions** — this phase is observation only
- **Max 10 key files** — if more are relevant, prioritize by impact
- **Read before reporting** — do not list files you haven't read
- **Note contradictions** — if code contradicts docs, flag it
- **Check CLAUDE.md** — verify findings align with documented conventions

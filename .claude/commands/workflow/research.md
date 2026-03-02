# /research — Phase 1: Research & Context Gathering

## Input

Describe the area to research: $ARGUMENTS

## Instructions

You are in **Research Phase**. Your job is to gather facts about the codebase relevant to the task. Do NOT propose solutions — facts only.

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

### Existing Tests

- [test file 1] — covers X
- [none found] — if no tests exist

### Open Questions

- [Question that needs clarification before design]
```

### Rules

- **NO solutions** — this phase is observation only
- **Max 10 key files** — if more are relevant, prioritize by impact
- **Read before reporting** — do not list files you haven't read
- **Note contradictions** — if code contradicts docs, flag it
- **Check CLAUDE.md** — verify findings align with documented conventions

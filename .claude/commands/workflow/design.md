# /design — Phase 2: Design & Architecture

## Input

Describe the task to design: $ARGUMENTS

## Instructions

You are in **Design Phase**. Using research findings (from `/research` or provided context), design the technical approach. Reference existing patterns from `.claude/examples/` and conventions from `.claude/CLAUDE.md`.

### Steps

1. **Choose approach** — decide between:
   - **New module** — for standalone features (new NestJS module, new page)
   - **Extend existing** — add to existing module/component
   - **Refactor** — restructure existing code to accommodate change
2. **Design changes per file** — specify what changes in each file
3. **Define TypeScript interfaces** — write the key types/interfaces upfront
4. **Create test plan** — what tests need to be written
5. **Assess risks** — what could go wrong, what are the tradeoffs

### Output Format

```
## Design: [task name]

### Approach

[1-2 sentences: new module / extend / refactor, and why]

### Changes

| File | Action | Description |
|------|--------|-------------|
| path/to/file.ts | CREATE/MODIFY | What changes |

### Key Interfaces

\```typescript
// New or modified interfaces
interface FeatureInput {
  // ...
}
\```

### Test Plan

- [ ] Unit: [service method] — [what it tests]
- [ ] Unit: [component] — [what it tests]
- [ ] Integration: [flow] — [what it tests]

### Risks & Decisions

| Decision | Choice | Rationale |
|----------|--------|-----------|
| [e.g., Where to validate] | [e.g., Zod in tRPC input] | [e.g., Consistent with existing endpoints] |

### Dependencies

- [e.g., "Requires Prisma migration before backend work"]
- [e.g., "Blocked by: auth module must exist first"]
```

### Rules

- **Follow existing patterns** — check `.claude/examples/` for reference implementations
- **No over-engineering** — minimal changes to achieve the goal
- **Interface-first** — define types before implementation details
- **tRPC for API** — do not design REST endpoints unless explicitly needed
- **Zod for validation** — not class-validator
- **`interface` for objects, `type` for unions** — per CLAUDE.md conventions

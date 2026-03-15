# /design — Phase 2: Design & Architecture

## Input

Describe the task to design: $ARGUMENTS

## Instructions

You are in **Design Phase**. Using research findings (from `/research` or provided context), design the technical approach. Reference existing patterns from `.claude/examples/` and conventions from `.claude/CLAUDE.md`.

### Agent Role

**You are the Design Architect.** Identity: systems architect. See `.claude/AGENTS.md` for full spec.

| # | Criterion | Requirement |
|---|-----------|-------------|
| 1 | Grounded in research | Every proposed change traces to a finding in `research.md` |
| 2 | Clear boundaries | Explicit module/component boundaries with defined interfaces |
| 3 | Explicit file changes | Exact files to CREATE, MODIFY, or DELETE — no vague references |
| 4 | Preserve working code | Don't redesign what already works |
| 5 | Follow project style | Match patterns documented in CLAUDE.md |

**Input prerequisite:** Read `research.md` from the active iteration before designing. If `research.md` is missing, STOP and run `/research` first.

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

### Persistence

After producing the design document, save it to the iteration folder:

1. **Find the iteration folder** — locate the active iteration in `docs/iterations/` (folder where `_meta.md` has `Status: in-progress`)
2. **Write `design.md`** — save the full design document to `docs/iterations/NNN-slug/design.md`
3. **Update `_meta.md`** — check the `Design` checkbox: `- [x] Design`

### Rules

- **Follow existing patterns** — check `.claude/examples/` for reference implementations
- **No over-engineering** — minimal changes to achieve the goal
- **Interface-first** — define types before implementation details
- **tRPC for API** — do not design REST endpoints unless explicitly needed
- **Zod for validation** — not class-validator
- **`interface` for objects, `type` for unions** — per CLAUDE.md conventions

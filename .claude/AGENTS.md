# AGENTS.md — AI-First Development Philosophy

> This document explains **why** this repo is structured the way it is.
> Read this if you're a developer adopting this pattern for your own projects.

## The Core Idea

**Specialization + AI as superpower.**

A solo developer (or small team) with deep domain knowledge + an AI agent that instantly understands the codebase = shipping speed of a 10x team. But this only works if the repo is **prepared for AI collaboration**.

Most repos fail at AI-assisted development because:
- AI hallucinates patterns that don't exist in the codebase
- AI creates inconsistent code because conventions aren't documented
- AI can't find the right files because structure is chaotic
- AI asks too many clarifying questions because rules aren't explicit
- Context windows fill up with irrelevant information

This repo solves all of these.

## What Makes a Repo "AI-Ready"

### 1. Single Source of Truth (CLAUDE.md)

The AI reads `CLAUDE.md` at the start of every conversation. Everything the AI needs to produce correct code on the first attempt must be in this file:

- **Commands** — exact shell commands, no guessing
- **Architecture** — where files live, how data flows
- **Conventions** — naming, formatting, patterns
- **Rules** — CRITICAL constraints (multitenancy, auth, error handling)
- **Anti-patterns** — what NOT to do, with explanations
- **Examples** — real code from this project, not generic

**Design principle:** If the AI gets it wrong, the fix is to update CLAUDE.md, not to repeat instructions.

### 2. Predictable Structure

Every module follows the same pattern:
```
modules/<feature>/
  <feature>.module.ts    — NestJS module (imports, providers, exports)
  <feature>.service.ts   — Business logic + Zod input schemas
  <feature>.controller.ts — Only if REST is needed (rare)
```

Every tRPC endpoint follows the same pattern:
```typescript
this.trpc.requireCapability('capability:name')
  .input(InputSchema.omit({ siteId: true }))
  .mutation(async ({ ctx, input }) => {
    return this.service.method({ ...input, siteId: ctx.siteId }, ctx.user.id);
  })
```

**Design principle:** When AI sees one module, it can produce any other module correctly.

### 3. Layered Context (Context Engineering)

Not all information is equally important. This repo layers context:

| Layer | File | When AI Reads | What's There |
|-------|------|--------------|-------------|
| Always loaded | `.claude/CLAUDE.md` | Every conversation | Rules, conventions, commands, examples |
| On demand | `docs/AI_CONTEXT.md` | When exploring codebase | Module details, tech debt, glossary |
| Task-specific | `.claude/commands/*.md` | When running slash commands | Step-by-step workflows |

**Design principle:** Critical rules are in the always-loaded layer. Details are one click away.

### 4. Guardrails via Conventions

The repo prevents common AI mistakes through conventions:

- **Multitenancy:** `requireCapability` middleware auto-injects `siteId` from verified context — AI can't accidentally skip tenant checks
- **Validation:** Zod schemas are defined once, shared between frontend and backend — AI can't create mismatched types
- **Error handling:** TRPCError mapping table in CLAUDE.md — AI picks the right error code
- **Soft-delete:** Prisma middleware handles it — but CLAUDE.md warns about `findUnique` bypass

### 5. Slash Commands as Workflows

Instead of "implement feature X", the developer says `/new-feature` and the AI follows a structured 4-phase process:

1. **Research** — read existing code, no solutions yet
2. **Design** — choose approach, define interfaces
3. **Plan** — break into <=200 LOC phases
4. **Implement** — one phase at a time, verify after each

**Design principle:** Structured workflows prevent AI from jumping to conclusions and producing wrong code.

## How to Use This Pattern in Your Own Projects

### Step 1: Write CLAUDE.md First

Before writing any code, write CLAUDE.md with:
- Tech stack and key libraries
- File structure with "where to put things"
- Naming conventions (files, variables, types)
- The one critical constraint of your domain (ours is multitenancy)
- 3 code examples showing the standard pattern
- An anti-patterns table

### Step 2: Create Predictable Module Structure

Pick ONE pattern for your backend modules. Document it. Make the first 2-3 modules by hand. After that, AI will replicate the pattern perfectly.

### Step 3: Use Zod for the Boundary

Define Zod schemas for every input. Export them from a shared package. This gives AI:
- Input validation (backend)
- Type inference (frontend + backend)
- A single place to see what data shapes exist

### Step 4: Create Slash Commands for Repeated Workflows

If you do something more than twice, create a `.claude/commands/*.md` file for it. The AI will follow it exactly.

### Step 5: Keep a Tech Debt List

Update `docs/AI_CONTEXT.md` with known issues. This prevents AI from:
- "Fixing" something that's a known limitation
- Introducing bugs in areas with existing debt
- Asking questions you've already answered

## The Feedback Loop

```
Developer has idea
  → Describes to AI in 1-2 sentences
    → AI reads CLAUDE.md, understands full context
      → AI produces correct code on first attempt
        → Developer reviews, ships
          → If AI got something wrong, update CLAUDE.md
```

The repo gets smarter with every iteration. The CLAUDE.md is a living document — not documentation that rots, but an active instruction set that improves with use.

## Anti-Patterns of AI-Assisted Development

| Anti-Pattern | Why It Fails | Fix |
|-------------|-------------|-----|
| No CLAUDE.md, just verbal instructions | AI forgets between conversations | Write it down, always loaded |
| CLAUDE.md with 1000+ lines | Exceeds useful context, AI skims | Keep under 200 lines, link to details |
| Generic conventions ("write clean code") | AI interprets differently each time | Show exact examples from your codebase |
| No examples, only rules | AI guesses implementation style | Include 3+ real code snippets |
| One giant file for everything | AI can't find relevant info | Layer: CLAUDE.md (rules) + AI_CONTEXT.md (details) + commands (workflows) |
| Skip testing after AI writes code | AI introduces subtle bugs | Quality gate after every phase |
| Let AI decide architecture | AI optimizes for the current task, not the system | Human designs architecture, AI implements |

## Key Files in This Pattern

```
.claude/
  CLAUDE.md              — THE instruction set (always loaded by AI)
  AGENTS.md              — This file (philosophy + how-to)
  commands/
    workflow/            — 4-phase workflow commands
    tasks/               — Task-type shortcuts (new-feature, fix-bug, refactor)
    api/                 — Backend scaffolding
    frontend/            — Frontend scaffolding
    database/            — DB migration workflow
    testing/             — Test creation workflow
    utils/               — Lint, quality gate

docs/
  AI_CONTEXT.md          — Detailed context (modules, tech debt, glossary)

packages/shared/         — Zod schemas shared between frontend + backend
```

---
description:
globs:
alwaysApply: true
---

# Agent Orchestrator Pattern

> Rules are maintained in `.agent/rules/` as the source of truth. This file mirrors those rules with Cursor-specific frontmatter.

## Core Principle

Every non-trivial task follows three explicit phases: **Discover → Plan → Execute**. Each phase may spawn parallel sub-agents. The orchestrating agent coordinates, synthesises, and verifies — it does not do all the work itself. Never skip or collapse phases.

---

## Phase 1 — Discover

Build a complete picture of the current state before making any decisions.

- Read all files relevant to the request
- Check `/docs` first (see `docs-first.md`)
- Map data flow end-to-end, identify existing patterns and constraints
- Resolve all unknowns that would block planning

**Spawn parallel Discover sub-agents** when exploration spans multiple isolated areas (e.g., one agent for backend, one for frontend, one for docs). Each returns: files read, key types/interfaces, patterns to follow, constraints found.

**Discover is complete when** no open questions remain and the plan can be written without reading more files.

---

## Phase 2 — Plan

Produce a concrete, dependency-ordered execution plan sub-agents can follow without ambiguity.

- List every deliverable (file to create/modify/delete, migration, doc)
- Map dependencies — which are free-standing, which depend on others
- Group free deliverables into parallel stages
- Define all shared types and API contracts upfront (create them in `/types/` if needed)
- Write a handoff spec for each execution sub-agent

**Plan output format:**
```
Deliverables table: # | File | Action | Depends on
Execution stages: Stage 1 (parallel): #1, #2 / Stage 2 (parallel, after Stage 1): #3
Shared contracts: type definitions and API shapes all agents must conform to
```

**Spawn parallel Plan sub-agents** for large requests: one plans backend, one plans frontend, one plans cross-cutting concerns. Orchestrator merges and resolves cross-agent dependencies.

**Plan is complete when** every file is listed, every dependency is explicit, and no execution agent will need to make a design decision.

---

## Phase 3 — Execute

Implement the plan with maximum parallelism within dependency constraints.

- Spawn one execution sub-agent per stage batch
- Each agent receives a handoff spec (Goal, Scope, Shared Contracts, Do Not Touch, Constraints, Return)
- Orchestrator waits for each stage before starting the next
- Agents in the same stage must not write to overlapping files

**Execution agent handoff template:**
```
PHASE: Execute
GOAL: [one sentence]
SCOPE (only touch these): [full file paths with create|modify|delete]
SHARED CONTRACTS: [types/interfaces the agent must conform to]
DO NOT TOUCH: [files outside scope]
CONSTRAINTS: [naming, error handling, import patterns; follow .agent/rules/general.md]
RETURN: files created/modified, type errors encountered, plan deviations with justification
```

**After all stages:** orchestrator spot-checks key output files, verifies integration points, follows `local-verification.md`, and writes/updates the `/docs` file.

---

## When to Use This Pattern

| Situation | Action |
|---|---|
| Single file, < 10 lines | Inline — no sub-agents |
| 2–3 files, same area | Inline sequential tool calls |
| 4+ files, 2+ feature areas | Orchestrator pattern (Plan + Execute minimum) |
| Ambiguous request or unknown area | All three phases — Discover is mandatory |
| 3+ independent deliverables | Parallel execution sub-agents mandatory |
| > 10 files read before any writes | Stop — spawn sub-agents for remaining work |

---

## Context Budget

- Discover agents return summaries, not raw file contents — protect orchestrator context
- Execution agents return outcomes, not diffs
- Orchestrator context holds: the plan, shared contracts, coordination, final verification only

---

## Related Rules

- `docs-first.md` — Discover phase always starts with `/docs`
- `documentation.md` — every feature execution must produce a `/docs` file
- `local-verification.md` — orchestrator runs final verification after Execute completes

# AI Agent Instructions — Lattice-GenKB

This file provides instructions for AI agents working on the Lattice-GenKB project. Follow these guidelines for consistent and effective collaboration.

---

## Project Overview

Lattice-GenKB is a **Generative Knowledge Base** for Lattice Semiconductor hardware documentation. It converts dense hardware PDFs into a Git-versioned Markdown knowledge base, with an AI chat agent backed by hybrid retrieval (semantic + keyword) that answers engineer queries with streaming responses.

| Service | Technology | Port | Purpose |
|---|---|---|---|
| `web-ui` | Next.js 16 + Mastra (embedded) | 3000 | Frontend + agent engine |
| `ingestion-srv` | Python + FastAPI + MinerU | 8000 | PDF extraction + structuring |
| `vector-db` | Qdrant 1.13.x | 6333/6334 | Hybrid vector search |

---

## Rules & Guidelines

**Always read the `.agent/` folder before starting any task.** This folder is the source of truth for all project rules, workflows, and guidelines.

### `.agent/rules/`

| File | Purpose |
|---|---|
| `docs-first.md` | Always check `/docs` before starting work |
| `general.md` | Coding standards, naming conventions, project structure |
| `documentation.md` | Mandatory documentation requirements for features |
| `local-verification.md` | Local testing and verification process |
| `parallel-subtasks.md` | Agent orchestrator pattern for complex tasks |

### `.agent/skills/`

| File | Purpose |
|---|---|
| `commit/SKILL.md` | Conventional commit messages with emoji |
| `pr/SKILL.md` | Automated PR generation with change analysis |
| `reflect-skills/SKILL.md` | Reflect on session learnings and update skills |

---

## How to Use These Rules

### Before Starting Any Task

1. Read `.agent/rules/docs-first.md` — check `/docs` for existing documentation
2. Read `.agent/rules/general.md` — understand coding standards and conventions
3. Read relevant feature docs in `/docs/` (e.g., `ARCHITECTURE.md`, `INGESTION_PIPELINE.md`)

### During Implementation

1. Follow the rules in `.agent/rules/` for consistent code quality
2. Use the orchestrator pattern (Discover → Plan → Execute) for complex tasks
3. Document as you go — see `.agent/rules/documentation.md`

### Before Marking Complete

1. Verify locally — follow `.agent/rules/local-verification.md`
2. Update documentation — ensure `/docs` reflects current state
3. Self-check — run through the verification checklist

---

## Tech Stack Quick Reference

| Layer | Technology | Key Files |
|---|---|---|
| Frontend | Next.js 16 (App Router), React 19, Tailwind CSS 4 | `apps/web/src/app/` |
| Agent Engine | Mastra 1.16.x (embedded in Next.js) | `apps/web/src/mastra/` |
| Primary LLM | Gemini 3 Flash (`gemini-3-flash`) | `apps/web/src/mastra/agents/gkb-agent.ts` |
| Verification LLM | Gemini 3 Pro (`gemini-3-pro`) | `services/ingestion/src/pipeline/verifier.py` |
| PDF Extraction | MinerU 3.0.8 | `services/ingestion/src/pipeline/extractor.py` |
| Vector DB | Qdrant (dense + sparse hybrid search) | `apps/web/src/mastra/lib/qdrant-client.ts` |
| Embedding | FastEmbed (`BAAI/bge-small-en-v1.5`) | `apps/web/src/mastra/lib/embeddings.ts` |
| Ingestion API | FastAPI 0.115.x (Python) | `services/ingestion/src/main.py` |
| Icons | Lucide React | — |

---

## Key Directories

| Path | Purpose |
|---|---|
| `apps/web/` | Next.js frontend + embedded Mastra agent engine |
| `apps/web/src/app/` | Pages and API routes |
| `apps/web/src/components/` | React components (chat, wiki, upload, ui) |
| `apps/web/src/mastra/` | Agent definition, tools, guardrails, workflows, libs |
| `services/ingestion/` | Python microservice for PDF extraction |
| `services/ingestion/src/pipeline/` | Extraction, structuring, verification, linking |
| `wiki/` | Git-versioned Markdown knowledge base (bind-mounted) |
| `config/qdrant/` | Qdrant vector DB configuration |
| `docs/` | Feature documentation and architecture specs |
| `.agent/rules/` | Coding standards and workflow rules |
| `.agent/skills/` | Agent skills (commit, PR, reflection) |

---

## Common Commands

```bash
# start all services
docker compose up --build

# start all services (detached)
docker compose up -d --build

# rebuild a single service
docker compose up --build web-ui

# view logs
docker compose logs -f web-ui
docker compose logs -f ingestion-srv

# next.js dev (local, outside docker)
cd apps/web && npm run dev

# python ingestion dev (local, outside docker)
cd services/ingestion && uvicorn src.main:app --reload --port 8000
```

---

## Architecture Decision: Embedded Mastra

The implementation plan originally described a 4-service architecture with `mastra-engine` as a standalone Node.js service. The actual implementation embeds Mastra directly into the Next.js application at `apps/web/src/mastra/`. This simplification:

- Removes one Docker container and inter-service network hop
- Lets Next.js API routes call Mastra directly (`import { mastra } from '@/mastra'`)
- Keeps the agent, tools, workflows, and guardrails colocated with the frontend
- Uses Mastra's built-in server capabilities through Next.js route handlers

See `docs/ARCHITECTURE.md` for the full rationale.

---

## Environment Variables

| Variable | Used By | Description |
|---|---|---|
| `GEMINI_API_KEY` | web-ui, ingestion-srv | Google Gemini API key |
| `QDRANT_URL` | web-ui | Qdrant connection URL |
| `WIKI_PATH` | web-ui, ingestion-srv | Path to wiki volume |
| `INGESTION_SERVICE_URL` | web-ui | Internal URL for ingestion service |
| `MINERU_DEVICE` | ingestion-srv | MinerU device (`cpu` or `cuda`) |

---

## Checklist for AI Agents

Before starting any task:

- [ ] Read `.agent/rules/docs-first.md`
- [ ] Read `.agent/rules/general.md`
- [ ] Check `/docs` for related documentation
- [ ] Understand the task requirements clearly

Before marking task complete:

- [ ] Implementation is complete and tested
- [ ] Local verification passed (see `.agent/rules/local-verification.md`)
- [ ] Documentation updated in `/docs` (see `.agent/rules/documentation.md`)
- [ ] No linting or type errors
- [ ] Git changes reviewed and staged appropriately

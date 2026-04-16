---
description: Coding standards, naming conventions, project structure for Lattice-GenKB
globs:
alwaysApply: true
---

# General Coding Rules

## Rule Creation

When instructed to "remember a rule," add or update a rule file in `.agent/rules/`.

## Tech Stack

- **Frontend**: Next.js 16 (App Router), React 19, Tailwind CSS 4
- **Agent Engine**: Mastra 1.16.x (embedded in Next.js at `apps/web/src/mastra/`)
- **AI SDK**: Vercel AI SDK v6 + `@mastra/ai-sdk`
- **Vector DB**: Qdrant (hybrid dense + sparse search)
- **Ingestion**: Python FastAPI + MinerU
- **Icons**: `lucide-react` — always prefer existing icons over custom SVGs

## Code Style & Naming

- Write clean, self-documenting code. Avoid obvious comments.
- Use kebab-case for file and folder names (e.g., `upload-dropzone.tsx`, `search-gkb.ts`).
- Do not prefix TypeScript interfaces/types with `I`. Use names like `SearchParams` instead of `ISearchParams`.
- Remove all unused variables and imports.
- Use path aliases from `tsconfig.json` (`@/*` maps to `./src/*`) instead of relative paths.

## Frontend (Next.js / React)

- Use `useCallback`, `useMemo`, `useState` where appropriate.
- Use `twMerge` from `tailwind-merge` for dynamic class merging.
- Do not create inline React node functions that are immediately executed in JSX — extract into components in the same file.
- JSX attribute values should not contain multi-line functions created in the same scope.
- Follow HTML event naming: `onChange`, `onClick`, `onSubmit` (not `onValueChange`).
- Prioritize Tailwind class utilities over other styling methods.

## Agent Engine (Mastra)

- Agent definitions live in `apps/web/src/mastra/agents/`.
- Tools are created with `createTool()` from `@mastra/core/tools` in `apps/web/src/mastra/tools/`.
- Workflows use `createWorkflow()` and `createStep()` from `@mastra/core/workflows`.
- Guardrails use `InputProcessor` and `OutputProcessor` from `@mastra/core/processors`.
- The Mastra instance is exported from `apps/web/src/mastra/index.ts` and imported in API routes as `import { mastra } from '@/mastra'`.

## Python (Ingestion Service)

- Source code lives in `services/ingestion/src/`.
- Routes in `src/routes/`, pipeline stages in `src/pipeline/`, shared libs in `src/lib/`.
- Use Pydantic models for request/response validation.
- Use `google-genai` SDK for Gemini API calls.
- Run with uvicorn: `uvicorn src.main:app --host 0.0.0.0 --port 8000`.

## Project Structure & Reusability

- Before creating new components, check `apps/web/src/components/` for reusable ones.
- UI primitives live in `apps/web/src/ui/` (button, input, spinner, split-pane).
- Hooks live in `apps/web/src/hooks/`.
- Shared library code for the agent engine lives in `apps/web/src/mastra/lib/`.
- Constants live in `apps/web/src/mastra/config/constants.ts`.

## Wiki / Knowledge Base

- All generated Markdown lives in the `wiki/` directory (Git-tracked, bind-mounted as Docker volume).
- Every `.md` file must have YAML frontmatter with: `id`, `title`, `source`, `part_ids`, `category`, `verified`, `created_at`.
- Inter-document references use `[[wiki-link|Display Text]]` syntax.
- Categories: `pinout`, `protocol`, `rtl`, `dsl`, `general`.

## Development Workflow

- Follow the local verification process in `local-verification.md` after completing changes.
- Do not automatically stage git changes.
- Do not change code unrelated to the request or objective.
- Check `/docs` before starting any task (see `docs-first.md`).

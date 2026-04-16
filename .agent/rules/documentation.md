---
description: Mandatory /docs file for every qualifying feature change in Lattice-GenKB
globs:
alwaysApply: true
---

# Feature Documentation Rule

## Documentation is Mandatory

Writing documentation in `/docs` is **not optional**. It is a required deliverable for every qualifying change. A task is not complete until the relevant `/docs` file exists or has been updated.

---

## What Requires a Doc

### Always requires a new or updated doc

| Change type | Action |
|---|---|
| New feature or user-facing capability | Create a new `/docs` file |
| New API endpoint(s) | Create or update the feature's doc |
| New agent tool or workflow | Create or update the feature's doc |
| New ingestion pipeline stage | Create or update the feature's doc |
| New page or significant UI flow | Create or update the feature's doc |
| New React hook or shared utility | Create or update the feature's doc |
| Modification to an existing flow's behavior | Update the existing `/docs` file |

### Does not require a doc

- Bug fixes that don't change behavior
- Style-only changes (CSS, spacing, colors)
- Refactoring with no behavioral change
- Config or tooling changes with no user-visible effect

---

## When to Write the Doc

Write or update the doc **as part of the same task**, before marking it complete.

1. Implement the feature
2. Verify it locally (see `local-verification.md`)
3. Write or update `/docs` — this is part of the task, not a separate step
4. Mark the task done

---

## Updating vs Creating

**Creating:** When implementing something entirely new, create a new file.

**Updating:** When extending or modifying an existing feature, find its existing `/docs` file and update it. Always check `ls /docs` before creating a new file.

When updating, add a `## Changelog` section at the bottom and append an entry:

```markdown
## Changelog

- **2026-04-16** — Added batch embedding support for large document ingestion
```

---

## File Naming

Use `SCREAMING_SNAKE_CASE` matching the feature domain:

```
/docs/ARCHITECTURE.md
/docs/INGESTION_PIPELINE.md
/docs/CHAT_AND_RAG.md
/docs/FRONTEND.md
/docs/WIKI_FORMAT.md
```

---

## Write for AI Agent Consumption

Documentation in this project is primarily read by AI agents. Write with that in mind:

- **Be explicit over implicit** — state the obvious if it prevents ambiguity
- **Prefer structured data over prose** — use tables, bullet lists, and code blocks
- **Use exact file paths** — always use full paths from project root (e.g., `apps/web/src/mastra/tools/search-gkb.ts`)
- **State the "why" alongside the "what"** — agents need intent to make correct decisions
- **Define every status code, enum, or magic value** — do not leave constants unexplained
- **Make flows machine-readable** — use numbered step lists for sequences
- **Be consistent with terminology** — use the same term throughout
- **Flag constraints and non-obvious behaviour** — use a `## Constraints & Edge Cases` section
- **Cross-reference related docs** — link to other `/docs` files when features are connected

---

## Required Sections

Every `/docs` file must contain these sections (omit only if genuinely not applicable):

```markdown
## Overview
One or two sentences: what this feature does and why it exists.

## Flow
Step-by-step numbered list of the full execution path, from trigger to result.

## Key Files
Table of exact file paths and their role in this feature.

## Data Shape
TypeScript types, Zod schemas, or JSON examples of key inputs/outputs.

## Constraints & Edge Cases
Bullet list of non-obvious rules, guards, and failure modes.

## Related Docs
Links to other /docs files that are relevant.

## Changelog
Running list of significant changes, newest first.
(Omit on first creation; add on first update.)
```

---

## Section Templates

### Flow example

```markdown
## Flow

1. User uploads PDF via drag-and-drop on `/chat` page
2. `POST /api/ingest` receives multipart form data, base64-encodes the PDF
3. Mastra `ingestionWorkflow` is triggered with `{ fileName, fileBuffer }`
4. Step 1: `call-ingestion-service` sends PDF to Python service at `POST /process`
5. Step 2: `write-to-wiki` persists `.md` files and images to the wiki volume
6. Step 3: `index-in-qdrant` generates embeddings and upserts vectors
7. Response returned to frontend with indexed file count
```

### Key Files example

```markdown
## Key Files

| File | Role |
|---|---|
| `apps/web/src/app/api/ingest/route.ts` | PDF upload handler, triggers ingestion workflow |
| `apps/web/src/mastra/workflows/ingestion.ts` | 3-step workflow: extract → write → index |
| `services/ingestion/src/routes/process.py` | FastAPI endpoint for PDF processing |
| `services/ingestion/src/pipeline/extractor.py` | MinerU PDF extraction wrapper |
| `apps/web/src/mastra/lib/qdrant-client.ts` | Vector upsert and hybrid search |
```

### Data Shape example

```markdown
## Data Shape

**Ingestion workflow input:**
```typescript
z.object({
  fileName: z.string(),
  fileBuffer: z.string(), // base64-encoded PDF
  sourceUrl: z.string().optional(),
})
```

**Wiki Markdown frontmatter:**
```yaml
id: "a1b2c3d4e5f6"
title: "Pinout Overview"
source: "LIF-MD6000-datasheet.pdf"
part_ids: ["LIF-MD6000"]
category: "pinout"
verified: true
created_at: "2026-04-05T12:00:00Z"
```
```

---

## Self-Check Before Finishing

Before marking any task complete, verify:

- [ ] `ls /docs` shows a file for this feature
- [ ] All required sections are present
- [ ] Every file path mentioned in the doc is accurate
- [ ] Enums, status values, and constants are defined
- [ ] Changelog updated if this is a modification

# Architecture

## Overview

Lattice-GenKB is a 3-service system that converts hardware PDFs into a searchable, AI-powered Markdown knowledge base. The system ingests PDFs through a Python pipeline, stores structured Markdown in a Git-versioned wiki, indexes content in Qdrant for hybrid search, and exposes an AI chat agent that answers hardware engineering questions with verified citations.

## Services

| Service | Container | Technology | Port | Source Path |
|---|---|---|---|---|
| Frontend + Agent Engine | `web-ui` | Next.js 16 + Mastra 1.16.x | 3000 | `apps/web/` |
| PDF Ingestion | `ingestion-srv` | Python 3.12 + FastAPI + MinerU | 8000 | `services/ingestion/` |
| Vector Database | `vector-db` | Qdrant 1.13.2 | 6333, 6334 | Docker image only |

### Why Mastra is Embedded in Next.js (Not Standalone)

The implementation plan originally described a 4-service architecture with `mastra-engine` as a standalone Node.js container. The actual implementation embeds Mastra directly in the Next.js app for these reasons:

1. **Fewer moving parts** — 3 containers instead of 4, no inter-service HTTP for chat
2. **Direct function calls** — API routes import `mastra` directly (`import { mastra } from '@/mastra'`) instead of proxying over HTTP
3. **Simpler deployment** — one Node.js process serves both the UI and the agent engine
4. **Same Mastra capabilities** — tools, workflows, guardrails, and processors work identically when embedded

The trade-off is that the agent engine cannot be scaled independently from the frontend. This is acceptable for the current use case.

## Data Flow: Query Path

```
User → web-ui (POST /api/chat)
  → Mastra gkbAgent (input processor: injection detection)
    → search_gkb tool → Qdrant (hybrid dense + sparse query with RRF fusion)
    → fetch_related_docs tool → wiki volume (read .md, resolve [[wiki-links]])
  → Mastra gkbAgent (output processor: unverified data warning)
  → SSE token stream → web-ui → User
```

Step-by-step:

1. User types a question in the chat UI at `/chat`
2. Frontend calls `POST /api/chat` with message history
3. `apps/web/src/app/api/chat/route.ts` passes params to `handleChatStream()` with the embedded Mastra instance
4. Input processor (`hardware-input-sanitizer`) checks for prompt injection patterns
5. Agent uses `search_gkb` tool for hybrid Qdrant search (dense BAAI/bge-small-en-v1.5 + sparse BM25, fused with RRF)
6. Agent optionally uses `fetch_related_docs` to traverse `[[wiki-links]]` for additional context
7. Output processor (`hardware-accuracy-guard`) checks if hardware values have source citations — retries if not
8. Response streams back as SSE tokens to the frontend `useChat` hook

## Data Flow: Ingestion Path

```
User → web-ui (POST /api/ingest, multipart PDF)
  → Mastra ingestionWorkflow
    → Step 1: call-ingestion-service → ingestion-srv (POST /process)
      → MinerU extraction → Structuring → Verification (Gemini 3 Pro) → Linking
    → Step 2: write-to-wiki → wiki volume (persist .md + images)
    → Step 3: index-in-qdrant → Qdrant (generate embeddings, upsert vectors)
  → Response → web-ui → User
```

Step-by-step:

1. User uploads PDF via the upload dropzone on the home page
2. `POST /api/ingest` base64-encodes the PDF and triggers the `ingestionWorkflow`
3. Workflow Step 1: sends PDF to Python service at `POST /process`
4. Python service runs MinerU extraction → atomization → Gemini 3 Pro verification → wiki-link generation
5. Returns ZIP of structured `.md` files with YAML frontmatter + extracted images
6. Workflow Step 2: writes files to the wiki volume at `WIKI_PATH`
7. Workflow Step 3: generates dense + sparse embeddings, upserts to Qdrant
8. Frontend displays completion status

## Storage

### Wiki Volume (`wiki/`)

- Bind-mounted Docker volume at `/data/wiki` inside containers
- Git-tracked Markdown files with YAML frontmatter
- Structure: `wiki/{source-slug}/{section-slug}.md`
- Images at `wiki/images/{source-slug}/`
- Standards at `wiki/standards/` (DSL grammar, RTL coding standard)

### Qdrant Collection (`gkb_documents`)

- Dense vectors: 384 dimensions (BAAI/bge-small-en-v1.5), Cosine distance
- Sparse vectors: IDF-weighted BM25
- Payload indices: `part_id` (keyword), `category` (keyword)
- Query strategy: Reciprocal Rank Fusion (RRF) with k=60

## Environment Variables

| Variable | Used By | Description | Default |
|---|---|---|---|
| `GEMINI_API_KEY` | web-ui, ingestion-srv | Google Gemini API key | — |
| `QDRANT_URL` | web-ui | Qdrant HTTP URL | `http://vector-db:6333` |
| `WIKI_PATH` | web-ui, ingestion-srv | Path to wiki volume | `/data/wiki` |
| `INGESTION_SERVICE_URL` | web-ui | Python ingestion service URL | `http://ingestion-srv:8000` |
| `MINERU_DEVICE` | ingestion-srv | MinerU compute device | `cpu` |

## Network

All services communicate on the `gkb-net` Docker bridge network. The web-ui exposes port 3000, ingestion-srv exposes port 8000, and Qdrant exposes ports 6333 (HTTP) and 6334 (gRPC).

## Key Constants

Defined in `apps/web/src/mastra/config/constants.ts`:

| Constant | Value | Purpose |
|---|---|---|
| `EMBEDDING_DIMENSIONS` | 384 | Dense vector size for Qdrant collection |
| `MAX_CONTENT_LENGTH` | 2000 | Max chars stored in Qdrant payload `content` field |
| `RRF_K` | 60 | Reciprocal Rank Fusion smoothing parameter |

## Related Docs

- [INGESTION_PIPELINE.md](./INGESTION_PIPELINE.md) — detailed ingestion flow
- [CHAT_AND_RAG.md](./CHAT_AND_RAG.md) — agent, tools, guardrails
- [FRONTEND.md](./FRONTEND.md) — pages, components, hooks
- [WIKI_FORMAT.md](./WIKI_FORMAT.md) — Markdown frontmatter and wiki-link contract

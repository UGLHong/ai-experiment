# Lattice-GenKB

> Generative Knowledge Base for Lattice Semiconductor hardware documentation.

Converts dense hardware PDFs (RTL specifications, pinout diagrams, DSL manuals) into a Git-versioned Markdown knowledge base. An AI chat agent backed by hybrid retrieval (semantic + keyword) answers engineer queries with streaming responses, while a Knowledge Inspector UI allows manual audit and correction.

## Architecture

| Service | Technology | Port | Purpose |
|---|---|---|---|
| `web-ui` | Next.js 16 + Mastra (embedded) | 3000 | Frontend + agent engine |
| `ingestion-srv` | Python 3.12 + FastAPI + MinerU | 8000 | PDF extraction + structuring |
| `vector-db` | Qdrant 1.13.2 | 6333 | Hybrid vector search |

Mastra is embedded directly in the Next.js application (not a standalone service). See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the full rationale.

## Quick Start

```bash
# 1. copy environment template
cp .env.example .env

# 2. add your Gemini API key
#    edit .env → set GEMINI_API_KEY=your-key

# 3. start all services
docker compose up --build
```

- **Home**: http://localhost:3000
- **Chat + Inspector**: http://localhost:3000/chat
- **Ingestion API docs**: http://localhost:8000/docs
- **Qdrant dashboard**: http://localhost:6333/dashboard

## Project Structure

```
apps/web/                        Next.js frontend + embedded Mastra agent engine
  src/app/                       Pages and API routes
  src/components/                React components (chat, wiki, upload, ui)
  src/mastra/                    Agent engine
    agents/                      GKB agent definition
    tools/                       search_gkb, fetch_related_docs, web_scrape
    guardrails/                  Input/output processors
    workflows/                   Ingestion + flag-error workflows
    lib/                         Qdrant client, embeddings, wiki-fs, gemini-cache
    config/                      Constants (embedding dims, RRF k, etc.)
services/ingestion/              Python microservice (MinerU PDF extraction)
  src/pipeline/                  Extraction, structuring, verification, linking
  src/routes/                    /process and /health endpoints
wiki/                            Git-versioned Markdown knowledge base
config/qdrant/                   Qdrant vector DB configuration
docs/                            Feature documentation (AI-agent-friendly)
.agent/                          Agent rules and skills
```

## Development

### Full stack (Docker)

```bash
docker compose up --build          # start all services
docker compose up -d --build       # start detached
docker compose logs -f web-ui      # view frontend logs
docker compose logs -f ingestion-srv  # view ingestion logs
docker compose down                # stop all services
```

### Frontend only (local)

```bash
cd apps/web
npm install
npm run dev                        # http://localhost:3000 (Turbopack)
```

Requires Qdrant running at `http://localhost:6333` (start with `docker compose up vector-db`).

### Ingestion service only (local)

```bash
cd services/ingestion
pip install -r requirements.txt
uvicorn src.main:app --reload --port 8000
```

## Environment Variables

| Variable | Description | Default |
|---|---|---|
| `GEMINI_API_KEY` | Google Gemini API key | — |
| `QDRANT_URL` | Qdrant connection URL | `http://vector-db:6333` |
| `WIKI_PATH` | Path to wiki volume | `/data/wiki` |
| `INGESTION_SERVICE_URL` | Internal URL for ingestion service | `http://ingestion-srv:8000` |
| `MINERU_DEVICE` | MinerU compute device (`cpu` or `cuda`) | `cpu` |

## Documentation

| Doc | Purpose |
|---|---|
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | System overview, data flows, key decisions |
| [docs/INGESTION_PIPELINE.md](docs/INGESTION_PIPELINE.md) | PDF-to-wiki pipeline |
| [docs/CHAT_AND_RAG.md](docs/CHAT_AND_RAG.md) | Agent, tools, guardrails, hybrid search |
| [docs/FRONTEND.md](docs/FRONTEND.md) | Pages, components, API routes |
| [docs/WIKI_FORMAT.md](docs/WIKI_FORMAT.md) | Markdown frontmatter and wiki-link contract |
| [implementation_plan.md](implementation_plan.md) | Original implementation plan |

## AI Agent Instructions

See [AGENTS.md](AGENTS.md) for AI agent guidelines, and `.agent/rules/` for coding standards. The `/docs` folder contains AI-agent-friendly feature documentation — always check it before starting any task.

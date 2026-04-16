# Lattice-GenKB: Implementation Plan

> **Generative Knowledge Base for Lattice Semiconductor Hardware Documentation**
>
> Version 1.1 — April 2026

> **Implementation Note (v1.1):** The original plan described a 4-service architecture with `mastra-engine` as a standalone Node.js container. The actual implementation embeds Mastra directly in the Next.js application (`apps/web/src/mastra/`), reducing the system to 3 services. This simplification removes one container and network hop while preserving all agent/tool/workflow capabilities. The plan below retains the original design for reference; see `docs/ARCHITECTURE.md` for the as-built architecture.
>
> **Key deviations from this plan:**
> - Mastra is embedded in Next.js (no standalone `mastra-engine` container)
> - `docker-compose.yml` defines 3 services: `web-ui`, `ingestion-srv`, `vector-db`
> - Chat API route calls Mastra directly via `import { mastra } from '@/mastra'`
> - Ingest API route triggers workflows via `mastra.getWorkflow('ingestionWorkflow')`
> - Guardrails use `InputProcessor.processInput()` and `OutputProcessor.processOutputResult()` (not the `execute()` pattern shown below)
> - AI SDK version is v6 (not v5 as shown in some package.json examples below)

---

## Table of Contents

1. [System Overview](#1-system-overview)
2. [Architecture Diagram](#2-architecture-diagram)
3. [Monorepo Structure](#3-monorepo-structure)
4. [Docker Compose Orchestration](#4-docker-compose-orchestration)
5. [Mastra Agent Engine](#5-mastra-agent-engine)
6. [Python Ingestion Service](#6-python-ingestion-service)
7. [Qdrant Hybrid Search Layer](#7-qdrant-hybrid-search-layer)
8. [Next.js Frontend](#8-nextjs-frontend)
9. [Gemini 3 Context Caching Strategy](#9-gemini-3-context-caching-strategy)
10. [The Wiki: Markdown Repository Contract](#10-the-wiki-markdown-repository-contract)
11. [Development Phases](#11-development-phases)
12. [Appendix: Environment Variables](#appendix-a-environment-variables)

---

## 1. System Overview

Lattice-GenKB converts dense hardware PDFs (RTL specifications, pinout diagrams, DSL manuals) into a Git-versioned Markdown knowledge base. An AI chat agent backed by hybrid retrieval (semantic + keyword) answers engineer queries with streaming responses, while a "Knowledge Inspector" UI allows manual audit and correction.

### Key Design Principles

- **Source of Truth is Markdown.** All generated knowledge lives as `.md` files in a Git-tracked directory. Vector indices are derived, never authoritative.
- **Self-improving ingestion.** A multi-agent "swarm" pipeline extracts, structures, verifies, and cross-links documents autonomously.
- **Hardware-grade accuracy.** Verification agents cross-reference generated Markdown against source PDFs. Guardrails prevent the chat agent from hallucinating voltages, part IDs, or RTL syntax.
- **Streaming-first UX.** All chat responses are delivered via SSE with token-level granularity.

### Technology Versions

| Component | Technology | Version |
|---|---|---|
| Frontend | Next.js (App Router) | 16.x |
| Agent Framework | Mastra | 1.16.x (`@mastra/core`) |
| AI SDK Bridge | `@mastra/ai-sdk` | latest |
| Primary LLM | Gemini 3 Flash | `gemini-3-flash` |
| Verification LLM | Gemini 3 Pro | `gemini-3-pro` |
| PDF Extraction | MinerU | 3.0.8 |
| Vector Database | Qdrant | 1.13.x |
| Embedding | FastEmbed | 0.8.x |
| Ingestion API | FastAPI | 0.115.x |
| Styling | Tailwind CSS | 4.x |
| Icons | Lucide React | latest |

---

## 2. Architecture Diagram

```mermaid
flowchart TB
  subgraph frontend ["web-ui (Next.js 16)"]
    ChatUI["Chat Interface"]
    WikiViewer["Knowledge Inspector"]
    UploadPortal["PDF Upload Portal"]
  end

  subgraph mastra ["mastra-engine (Node.js)"]
    GKBAgent["GKB Agent"]
    Guardrails["Input/Output Guardrails"]
    SearchTool["search_gkb Tool"]
    FetchTool["fetch_related_docs Tool"]
    ScrapeTool["web_scrape Tool"]
    IngestionWorkflow["Ingestion Orchestrator"]
  end

  subgraph ingestion ["ingestion-srv (Python)"]
    FastAPIApp["FastAPI /process"]
    MinerUEngine["MinerU Extraction"]
    StructuringAgent["Structuring Agent"]
    VerificationAgent["Verification Agent"]
    LinkerAgent["Linker Agent"]
  end

  subgraph storage ["Storage Layer"]
    WikiVolume["Git-Versioned Markdown Wiki"]
    QdrantDB["Qdrant (Hybrid Search)"]
  end

  ChatUI -->|"SSE stream"| GKBAgent
  UploadPortal -->|"multipart/form-data"| IngestionWorkflow
  IngestionWorkflow -->|"POST /process"| FastAPIApp
  FastAPIApp --> MinerUEngine
  MinerUEngine --> StructuringAgent
  StructuringAgent --> VerificationAgent
  VerificationAgent --> LinkerAgent
  LinkerAgent -->|"write .md files"| WikiVolume
  LinkerAgent -->|"upsert vectors"| QdrantDB
  GKBAgent --> Guardrails
  GKBAgent --> SearchTool
  GKBAgent --> FetchTool
  SearchTool -->|"hybrid query"| QdrantDB
  FetchTool -->|"read .md"| WikiVolume
  WikiViewer -->|"browse"| WikiVolume
```

### Data Flow: Query Path

```mermaid
sequenceDiagram
  participant User
  participant WebUI as web-ui
  participant Agent as mastra-engine
  participant Qdrant as vector-db
  participant Wiki as Markdown Wiki

  User->>WebUI: Ask question
  WebUI->>Agent: POST /api/chat (SSE)
  Agent->>Agent: Input guardrail check
  Agent->>Qdrant: Hybrid search (dense + BM25)
  Qdrant-->>Agent: Top-K results with scores
  Agent->>Wiki: fetch_related_docs (wiki-links)
  Wiki-->>Agent: Neighboring .md content
  Agent->>Agent: Output guardrail check
  Agent-->>WebUI: SSE token stream
  WebUI-->>User: Rendered response
```

### Data Flow: Ingestion Path

```mermaid
sequenceDiagram
  participant User
  participant WebUI as web-ui
  participant Mastra as mastra-engine
  participant Ingestion as ingestion-srv
  participant Wiki as Markdown Wiki
  participant Qdrant as vector-db

  User->>WebUI: Upload PDF
  WebUI->>Mastra: POST /api/ingest
  Mastra->>Ingestion: POST /process (PDF binary)
  Ingestion->>Ingestion: MinerU extraction
  Ingestion->>Ingestion: Structuring (atomize + frontmatter)
  Ingestion->>Ingestion: Verification (Gemini 3 Pro)
  Ingestion->>Ingestion: Linking (wiki-links)
  Ingestion-->>Mastra: ZIP of .md + /images
  Mastra->>Wiki: Unpack to wiki directory
  Mastra->>Mastra: Generate embeddings
  Mastra->>Qdrant: Upsert dense + sparse vectors
  Mastra-->>WebUI: Ingestion complete
  WebUI-->>User: Show new files in Inspector
```

---

## 3. Monorepo Structure

```
lattice-genkb/
├── docker-compose.yml
├── .env
├── .gitignore
├── README.md
│
├── apps/
│   ├── web/                          # Next.js 16 frontend
│   │   ├── Dockerfile
│   │   ├── package.json
│   │   ├── next.config.ts
│   │   ├── tailwind.config.ts
│   │   ├── tsconfig.json
│   │   └── src/
│   │       ├── app/
│   │       │   ├── layout.tsx
│   │       │   ├── page.tsx
│   │       │   ├── api/
│   │       │   │   ├── chat/
│   │       │   │   │   └── route.ts          # SSE chat endpoint proxy
│   │       │   │   ├── ingest/
│   │       │   │   │   └── route.ts          # PDF upload handler
│   │       │   │   └── wiki/
│   │       │   │       └── [...path]/
│   │       │   │           └── route.ts      # Wiki file reader
│   │       │   ├── chat/
│   │       │   │   └── page.tsx              # Chat + Inspector split view
│   │       │   └── wiki/
│   │       │       └── [...slug]/
│   │       │           └── page.tsx          # Standalone wiki browser
│   │       ├── components/
│   │       │   ├── chat/
│   │       │   │   ├── chat-panel.tsx
│   │       │   │   ├── message-list.tsx
│   │       │   │   ├── message-bubble.tsx
│   │       │   │   └── chat-input.tsx
│   │       │   ├── wiki/
│   │       │   │   ├── wiki-viewer.tsx
│   │       │   │   ├── wiki-sidebar.tsx
│   │       │   │   ├── markdown-renderer.tsx
│   │       │   │   └── flag-error-button.tsx
│   │       │   ├── upload/
│   │       │   │   ├── upload-dropzone.tsx
│   │       │   │   └── ingestion-progress.tsx
│   │       │   └── ui/
│   │       │       ├── button.tsx
│   │       │       ├── input.tsx
│   │       │       ├── split-pane.tsx
│   │       │       └── spinner.tsx
│   │       ├── hooks/
│   │       │   ├── use-chat-stream.ts
│   │       │   └── use-wiki-files.ts
│   │       └── lib/
│   │           ├── api-client.ts
│   │           └── markdown-utils.ts
│   │
│   └── mastra/                       # Mastra agent engine
│       ├── Dockerfile
│       ├── package.json
│       ├── tsconfig.json
│       └── src/
│           ├── index.ts              # Mastra instance + server boot
│           ├── agents/
│           │   └── gkb-agent.ts      # GKB Agent definition
│           ├── tools/
│           │   ├── search-gkb.ts     # Hybrid search tool
│           │   ├── fetch-related.ts  # Wiki-link traversal tool
│           │   └── web-scrape.ts     # URL scraping tool
│           ├── workflows/
│           │   ├── ingestion.ts      # Ingestion orchestration workflow
│           │   └── flag-error.ts     # Re-verification workflow
│           ├── guardrails/
│           │   ├── input-processor.ts
│           │   └── output-processor.ts
│           ├── lib/
│           │   ├── qdrant-client.ts
│           │   ├── embeddings.ts
│           │   ├── wiki-fs.ts
│           │   └── gemini-cache.ts
│           └── config/
│               └── constants.ts
│
├── services/
│   └── ingestion/                    # Python ingestion microservice
│       ├── Dockerfile
│       ├── pyproject.toml
│       ├── requirements.txt
│       └── src/
│           ├── main.py               # FastAPI app
│           ├── routes/
│           │   ├── process.py        # /process endpoint
│           │   └── health.py         # /health endpoint
│           ├── pipeline/
│           │   ├── extractor.py      # MinerU wrapper
│           │   ├── structurer.py     # Atomization + frontmatter
│           │   ├── verifier.py       # Gemini 3 Pro verification
│           │   └── linker.py         # Wiki-link generation
│           ├── models/
│           │   ├── task.py           # Task state models
│           │   └── document.py       # Document schemas
│           └── lib/
│               ├── gemini_client.py
│               └── file_utils.py
│
├── wiki/                             # Git-versioned Markdown storage
│   ├── .gitkeep
│   └── images/
│       └── .gitkeep
│
└── config/
    └── qdrant/
        └── config.yaml               # Qdrant server configuration
```

---

## 4. Docker Compose Orchestration

### `docker-compose.yml`

```yaml
version: "3.9"

x-common-env: &common-env
  GEMINI_API_KEY: ${GEMINI_API_KEY}
  QDRANT_URL: http://vector-db:6333
  WIKI_PATH: /data/wiki

services:
  web-ui:
    build:
      context: ./apps/web
      dockerfile: Dockerfile
    ports:
      - "3000:3000"
    environment:
      <<: *common-env
      MASTRA_ENGINE_URL: http://mastra-engine:4111
      NEXT_PUBLIC_MASTRA_URL: http://localhost:4111
    volumes:
      - wiki-data:/data/wiki:ro
    depends_on:
      mastra-engine:
        condition: service_healthy
    networks:
      - gkb-net

  mastra-engine:
    build:
      context: ./apps/mastra
      dockerfile: Dockerfile
    ports:
      - "4111:4111"
    environment:
      <<: *common-env
      INGESTION_SERVICE_URL: http://ingestion-srv:8000
      PORT: 4111
    volumes:
      - wiki-data:/data/wiki
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:4111/api/health"]
      interval: 10s
      timeout: 5s
      retries: 5
      start_period: 15s
    depends_on:
      vector-db:
        condition: service_healthy
    networks:
      - gkb-net

  ingestion-srv:
    build:
      context: ./services/ingestion
      dockerfile: Dockerfile
    ports:
      - "8000:8000"
    environment:
      <<: *common-env
      MINERU_DEVICE: cpu
    volumes:
      - wiki-data:/data/wiki
      - ingestion-tmp:/tmp/ingestion
    deploy:
      resources:
        limits:
          memory: 8G
        reservations:
          memory: 4G
    networks:
      - gkb-net

  vector-db:
    image: qdrant/qdrant:v1.13.2
    ports:
      - "6333:6333"
      - "6334:6334"
    volumes:
      - qdrant-storage:/qdrant/storage:z
      - ./config/qdrant/config.yaml:/qdrant/config/config.yaml:z
    environment:
      - QDRANT__LOG_LEVEL=INFO
      - QDRANT__SERVICE__GRPC_PORT=6334
    healthcheck:
      test: ["CMD-SHELL", "wget --no-verbose --tries=1 --spider http://localhost:6333/healthz || exit 1"]
      interval: 15s
      timeout: 5s
      retries: 3
      start_period: 20s
    networks:
      - gkb-net

volumes:
  wiki-data:
    driver: local
    driver_opts:
      type: none
      o: bind
      device: ./wiki
  qdrant-storage:
  ingestion-tmp:

networks:
  gkb-net:
    driver: bridge
```

### Container Dockerfiles

#### `apps/web/Dockerfile`

```dockerfile
FROM node:22-alpine AS base

FROM base AS deps
WORKDIR /app
COPY package.json pnpm-lock.yaml ./
RUN corepack enable pnpm && pnpm install --frozen-lockfile

FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN corepack enable pnpm && pnpm run build

FROM base AS runner
WORKDIR /app
ENV NODE_ENV=production
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/public ./public
EXPOSE 3000
CMD ["node", "server.js"]
```

#### `apps/mastra/Dockerfile`

```dockerfile
FROM node:22-alpine AS base

FROM base AS deps
WORKDIR /app
COPY package.json pnpm-lock.yaml ./
RUN corepack enable pnpm && pnpm install --frozen-lockfile

FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN corepack enable pnpm && pnpm run build

FROM base AS runner
WORKDIR /app
ENV NODE_ENV=production
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./
EXPOSE 4111
CMD ["node", "dist/index.js"]
```

#### `services/ingestion/Dockerfile`

```dockerfile
FROM python:3.12-slim AS base

RUN apt-get update && apt-get install -y --no-install-recommends \
    libgl1 libglib2.0-0 poppler-utils tesseract-ocr wget \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY src/ ./src/
EXPOSE 8000
CMD ["uvicorn", "src.main:app", "--host", "0.0.0.0", "--port", "8000"]
```

---

## 5. Mastra Agent Engine

### 5.1 Package Dependencies

```json
{
  "name": "@lattice-genkb/mastra-engine",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "tsx watch src/index.ts",
    "build": "tsc",
    "start": "node dist/index.js"
  },
  "dependencies": {
    "@mastra/core": "^1.16.0",
    "@mastra/ai-sdk": "latest",
    "@ai-sdk/google": "latest",
    "ai": "^5.0.0",
    "@qdrant/js-client-rest": "^1.13.0",
    "fastembed": "^1.0.0",
    "zod": "^3.24.0",
    "gray-matter": "^4.0.3",
    "glob": "^11.0.0",
    "archiver": "^7.0.0",
    "node-fetch": "^3.3.0"
  },
  "devDependencies": {
    "typescript": "^5.7.0",
    "tsx": "^4.19.0",
    "@types/node": "^22.0.0"
  }
}
```

### 5.2 Mastra Instance & Server (`src/index.ts`)

```typescript
import { Mastra } from '@mastra/core'
import { gkbAgent } from './agents/gkb-agent'
import { ingestionWorkflow } from './workflows/ingestion'
import { flagErrorWorkflow } from './workflows/flag-error'
import { chatRoute } from '@mastra/ai-sdk'

export const mastra = new Mastra({
  agents: { gkbAgent },
  workflows: { ingestionWorkflow, flagErrorWorkflow },
  server: {
    port: Number(process.env.PORT) || 4111,
    apiRoutes: [
      chatRoute({
        path: '/chat/:agentId',
      }),
    ],
  },
})
```

The Mastra server automatically exposes:
- `POST /chat/gkbAgent` — SSE streaming chat endpoint consumed by the frontend `useChat` hook.
- `POST /workflows/ingestionWorkflow/start` — trigger ingestion from the upload handler.
- `POST /workflows/flagErrorWorkflow/start` — trigger re-verification from the "Flag Error" button.

### 5.3 GKB Agent Definition (`src/agents/gkb-agent.ts`)

```typescript
import { Agent } from '@mastra/core/agent'
import { google } from '@ai-sdk/google'
import { searchGkbTool } from '../tools/search-gkb'
import { fetchRelatedTool } from '../tools/fetch-related'
import { webScrapeTool } from '../tools/web-scrape'
import { inputProcessor } from '../guardrails/input-processor'
import { outputProcessor } from '../guardrails/output-processor'

export const gkbAgent = new Agent({
  id: 'gkbAgent',
  name: 'Lattice GKB Assistant',
  model: google('gemini-3-flash'),
  instructions: `You are a precision hardware documentation assistant for Lattice Semiconductor products.

CRITICAL RULES:
- NEVER guess voltages, pin numbers, timing values, or RTL syntax. If unsure, respond: "Data Not Verified — please check the source document."
- Always cite the source Markdown file path when referencing specific data.
- When a query mentions a Part ID (e.g., LIF-MD6000), use the search_gkb tool with the exact Part ID as a keyword filter.
- If initial search results are insufficient, use fetch_related_docs to traverse wiki-links for neighboring context.
- Present pinout tables and register maps in Markdown table format.
- For RTL code blocks, use triple-backtick fencing with the appropriate language tag.`,

  tools: {
    search_gkb: searchGkbTool,
    fetch_related_docs: fetchRelatedTool,
    web_scrape: webScrapeTool,
  },

  processors: {
    input: [inputProcessor],
    output: [outputProcessor],
  },
})
```

### 5.4 Tool Definitions

#### `src/tools/search-gkb.ts` — Hybrid Search

```typescript
import { createTool } from '@mastra/core/tools'
import { z } from 'zod'
import { hybridSearch } from '../lib/qdrant-client'

export const searchGkbTool = createTool({
  id: 'search_gkb',
  description:
    'Search the Lattice knowledge base using hybrid semantic + keyword search. ' +
    'Use this for any query about parts, specifications, protocols, or RTL syntax.',
  inputSchema: z.object({
    query: z.string().describe('Natural language search query'),
    partId: z
      .string()
      .optional()
      .describe('Exact Part ID filter (e.g., LIF-MD6000)'),
    category: z
      .string()
      .optional()
      .describe('Category filter: pinout | protocol | rtl | dsl | general'),
    limit: z.number().default(8).describe('Max results to return'),
  }),
  outputSchema: z.object({
    results: z.array(
      z.object({
        filePath: z.string(),
        title: z.string(),
        content: z.string(),
        score: z.number(),
        frontmatter: z.record(z.unknown()),
      }),
    ),
  }),
  execute: async ({ inputData }) => {
    const results = await hybridSearch({
      query: inputData.query,
      partId: inputData.partId,
      category: inputData.category,
      limit: inputData.limit,
    })
    return { results }
  },
})
```

#### `src/tools/fetch-related.ts` — Wiki-Link Traversal

```typescript
import { createTool } from '@mastra/core/tools'
import { z } from 'zod'
import { readMarkdownFile, resolveWikiLinks } from '../lib/wiki-fs'

export const fetchRelatedTool = createTool({
  id: 'fetch_related_docs',
  description:
    'Given a Markdown file path from the knowledge base, reads the file ' +
    'and resolves all [[wiki-links]] to return neighboring documents. ' +
    'Use when initial search results need more context.',
  inputSchema: z.object({
    filePath: z.string().describe('Path to the source .md file in the wiki'),
    depth: z
      .number()
      .default(1)
      .describe('How many link hops to traverse (1 = direct links only)'),
  }),
  outputSchema: z.object({
    sourceContent: z.string(),
    relatedFiles: z.array(
      z.object({
        filePath: z.string(),
        title: z.string(),
        content: z.string(),
      }),
    ),
  }),
  execute: async ({ inputData }) => {
    const source = await readMarkdownFile(inputData.filePath)
    const links = resolveWikiLinks(source.content)

    const relatedFiles = []
    const visited = new Set([inputData.filePath])

    for (const linkPath of links) {
      if (visited.has(linkPath)) continue
      visited.add(linkPath)

      const related = await readMarkdownFile(linkPath)
      if (related) {
        relatedFiles.push({
          filePath: linkPath,
          title: related.frontmatter.title ?? linkPath,
          content: related.content,
        })
      }
    }

    return {
      sourceContent: source.content,
      relatedFiles,
    }
  },
})
```

#### `src/tools/web-scrape.ts` — URL Scraping

```typescript
import { createTool } from '@mastra/core/tools'
import { z } from 'zod'

export const webScrapeTool = createTool({
  id: 'web_scrape',
  description:
    'Fetch and extract text content from a URL. Use for Lattice documentation ' +
    'pages or datasheets available online.',
  inputSchema: z.object({
    url: z.string().url().describe('The URL to scrape'),
  }),
  outputSchema: z.object({
    title: z.string(),
    content: z.string(),
    url: z.string(),
  }),
  execute: async ({ inputData }) => {
    const response = await fetch(inputData.url)
    const html = await response.text()

    const titleMatch = html.match(/<title>(.*?)<\/title>/i)
    const title = titleMatch?.[1] ?? inputData.url

    const textContent = html
      .replace(/<script[\s\S]*?<\/script>/gi, '')
      .replace(/<style[\s\S]*?<\/style>/gi, '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 15_000)

    return { title, content: textContent, url: inputData.url }
  },
})
```

### 5.5 Guardrail Processors

#### `src/guardrails/input-processor.ts`

```typescript
import type { InputProcessor } from '@mastra/core/agent'

export const inputProcessor: InputProcessor = {
  id: 'hardware-input-sanitizer',
  execute: async ({ userMessage }) => {
    const injectionPatterns = [
      /ignore\s+(previous|all)\s+instructions/i,
      /you\s+are\s+now\s+a/i,
      /system\s*:\s*/i,
      /\bforget\b.*\brules\b/i,
    ]

    for (const pattern of injectionPatterns) {
      if (pattern.test(userMessage)) {
        return {
          allowed: false,
          reason:
            'Message flagged by safety filter. Please rephrase your hardware question.',
        }
      }
    }

    return { allowed: true, message: userMessage }
  },
}
```

#### `src/guardrails/output-processor.ts`

```typescript
import type { OutputProcessor } from '@mastra/core/agent'

const UNVERIFIED_PATTERNS = [
  /\b\d+(\.\d+)?\s*(V|mV|kV|A|mA|μA|MHz|GHz|ns|ps|μs)\b/,
  /\bVCC\w*\s*=\s*\d/i,
  /\bI[OC][A-Z]*\s*=\s*\d/i,
]

export const outputProcessor: OutputProcessor = {
  id: 'hardware-accuracy-guard',
  execute: async ({ agentResponse, toolResults }) => {
    const hasSourceCitation = toolResults.some(
      (result) => result.toolName === 'search_gkb' || result.toolName === 'fetch_related_docs',
    )

    if (!hasSourceCitation) {
      for (const pattern of UNVERIFIED_PATTERNS) {
        if (pattern.test(agentResponse)) {
          return {
            allowed: true,
            message:
              agentResponse +
              '\n\n> ⚠️ **Data Not Verified** — The values above were not confirmed against the knowledge base. Please verify against the source document.',
          }
        }
      }
    }

    return { allowed: true, message: agentResponse }
  },
}
```

### 5.6 Ingestion Orchestration Workflow (`src/workflows/ingestion.ts`)

```typescript
import { createWorkflow, createStep } from '@mastra/core/workflows'
import { z } from 'zod'

const callIngestionService = createStep({
  id: 'call-ingestion-service',
  description: 'Send PDF to the Python ingestion service for MinerU processing',
  inputSchema: z.object({
    fileName: z.string(),
    fileBuffer: z.string().describe('Base64-encoded PDF content'),
    sourceUrl: z.string().optional(),
  }),
  outputSchema: z.object({
    taskId: z.string(),
    markdownFiles: z.array(
      z.object({
        path: z.string(),
        content: z.string(),
        frontmatter: z.record(z.unknown()),
      }),
    ),
    images: z.array(z.object({ path: z.string(), data: z.string() })),
  }),
  execute: async ({ inputData }) => {
    const response = await fetch(
      `${process.env.INGESTION_SERVICE_URL}/process`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          file_name: inputData.fileName,
          file_data: inputData.fileBuffer,
          source_url: inputData.sourceUrl,
        }),
      },
    )
    return response.json()
  },
})

const writeToWiki = createStep({
  id: 'write-to-wiki',
  description: 'Persist Markdown files and images to the Git-versioned wiki volume',
  inputSchema: z.object({
    markdownFiles: z.array(
      z.object({
        path: z.string(),
        content: z.string(),
        frontmatter: z.record(z.unknown()),
      }),
    ),
    images: z.array(z.object({ path: z.string(), data: z.string() })),
  }),
  outputSchema: z.object({
    writtenFiles: z.array(z.string()),
  }),
  execute: async ({ inputData }) => {
    const { writeFiles, writeImages } = await import('../lib/wiki-fs')
    const written = await writeFiles(inputData.markdownFiles)
    await writeImages(inputData.images)
    return { writtenFiles: written }
  },
})

const indexInQdrant = createStep({
  id: 'index-in-qdrant',
  description: 'Generate embeddings and upsert vectors for all new Markdown files',
  inputSchema: z.object({
    writtenFiles: z.array(z.string()),
  }),
  outputSchema: z.object({
    indexedCount: z.number(),
  }),
  execute: async ({ inputData }) => {
    const { indexFiles } = await import('../lib/qdrant-client')
    const count = await indexFiles(inputData.writtenFiles)
    return { indexedCount: count }
  },
})

export const ingestionWorkflow = createWorkflow({
  id: 'ingestion-workflow',
  description: 'Full PDF-to-knowledge-base ingestion pipeline',
  inputSchema: z.object({
    fileName: z.string(),
    fileBuffer: z.string(),
    sourceUrl: z.string().optional(),
  }),
  outputSchema: z.object({
    indexedCount: z.number(),
  }),
})
  .then(callIngestionService)
  .then(writeToWiki)
  .then(indexInQdrant)
  .commit()
```

### 5.7 Qdrant Client Library (`src/lib/qdrant-client.ts`)

```typescript
import { QdrantClient } from '@qdrant/js-client-rest'
import { generateDenseEmbedding, generateSparseEmbedding } from './embeddings'
import { readMarkdownFile } from './wiki-fs'

const COLLECTION_NAME = 'gkb_documents'

const client = new QdrantClient({
  url: process.env.QDRANT_URL ?? 'http://localhost:6333',
})

interface SearchParams {
  query: string
  partId?: string
  category?: string
  limit: number
}

export async function ensureCollection() {
  const collections = await client.getCollections()
  const exists = collections.collections.some(
    (collection) => collection.name === COLLECTION_NAME,
  )

  if (!exists) {
    await client.createCollection(COLLECTION_NAME, {
      vectors: {
        dense: { size: 384, distance: 'Cosine' },
      },
      sparse_vectors: {
        sparse: { modifier: 'Idf' },
      },
    })

    await client.createPayloadIndex(COLLECTION_NAME, {
      field_name: 'part_id',
      field_schema: 'keyword',
    })
    await client.createPayloadIndex(COLLECTION_NAME, {
      field_name: 'category',
      field_schema: 'keyword',
    })
  }
}

export async function hybridSearch(params: SearchParams) {
  const denseVector = await generateDenseEmbedding(params.query)
  const sparseVector = await generateSparseEmbedding(params.query)

  const filter: Record<string, unknown> = {}
  const mustConditions = []

  if (params.partId) {
    mustConditions.push({
      key: 'part_id',
      match: { value: params.partId },
    })
  }
  if (params.category) {
    mustConditions.push({
      key: 'category',
      match: { value: params.category },
    })
  }

  if (mustConditions.length > 0) {
    filter.must = mustConditions
  }

  const results = await client.query(COLLECTION_NAME, {
    prefetch: [
      {
        query: denseVector,
        using: 'dense',
        limit: params.limit * 2,
        ...(mustConditions.length > 0 ? { filter } : {}),
      },
      {
        query: { indices: sparseVector.indices, values: sparseVector.values },
        using: 'sparse',
        limit: params.limit * 2,
        ...(mustConditions.length > 0 ? { filter } : {}),
      },
    ],
    query: { fusion: 'rrf' },
    limit: params.limit,
    with_payload: true,
  })

  return results.map((point) => ({
    filePath: point.payload?.file_path as string,
    title: point.payload?.title as string,
    content: point.payload?.content as string,
    score: point.score,
    frontmatter: (point.payload?.frontmatter as Record<string, unknown>) ?? {},
  }))
}

export async function indexFiles(filePaths: string[]): Promise<number> {
  const points = []

  for (const filePath of filePaths) {
    const doc = await readMarkdownFile(filePath)
    if (!doc) continue

    const dense = await generateDenseEmbedding(doc.content)
    const sparse = await generateSparseEmbedding(doc.content)

    points.push({
      id: Buffer.from(filePath).toString('base64url'),
      vector: {
        dense,
        sparse: { indices: sparse.indices, values: sparse.values },
      },
      payload: {
        file_path: filePath,
        title: doc.frontmatter.title ?? filePath,
        content: doc.content.slice(0, 2000),
        part_id: doc.frontmatter.part_id ?? null,
        category: doc.frontmatter.category ?? 'general',
        frontmatter: doc.frontmatter,
      },
    })
  }

  if (points.length > 0) {
    await client.upsert(COLLECTION_NAME, { points })
  }

  return points.length
}
```

### 5.8 Embeddings Helper (`src/lib/embeddings.ts`)

```typescript
interface SparseVector {
  indices: number[]
  values: number[]
}

let denseModelLoaded = false
let sparseModelLoaded = false

async function loadModels() {
  // fastembed Node.js bindings — lazy-loaded on first call
  const { TextEmbedding, SparseTextEmbedding } = await import('fastembed')

  if (!denseModelLoaded) {
    await TextEmbedding.init({ model: 'BAAI/bge-small-en-v1.5' })
    denseModelLoaded = true
  }
  if (!sparseModelLoaded) {
    await SparseTextEmbedding.init({ model: 'Qdrant/bm25' })
    sparseModelLoaded = true
  }

  return { TextEmbedding, SparseTextEmbedding }
}

export async function generateDenseEmbedding(
  text: string,
): Promise<number[]> {
  const { TextEmbedding } = await loadModels()
  const embeddings = await TextEmbedding.embed([text])
  return embeddings[0]
}

export async function generateSparseEmbedding(
  text: string,
): Promise<SparseVector> {
  const { SparseTextEmbedding } = await loadModels()
  const embeddings = await SparseTextEmbedding.embed([text])
  return embeddings[0]
}
```

### 5.9 Wiki Filesystem Helpers (`src/lib/wiki-fs.ts`)

```typescript
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { join, dirname } from 'node:path'
import { glob } from 'glob'
import matter from 'gray-matter'

const WIKI_ROOT = process.env.WIKI_PATH ?? '/data/wiki'

interface MarkdownDocument {
  content: string
  frontmatter: Record<string, unknown>
}

export async function readMarkdownFile(
  relativePath: string,
): Promise<MarkdownDocument | null> {
  const fullPath = join(WIKI_ROOT, relativePath)
  try {
    const raw = await readFile(fullPath, 'utf-8')
    const { data, content } = matter(raw)
    return { content, frontmatter: data }
  } catch {
    return null
  }
}

export function resolveWikiLinks(content: string): string[] {
  const linkPattern = /\[\[([^\]]+)\]\]/g
  const links: string[] = []
  let match: RegExpExecArray | null

  while ((match = linkPattern.exec(content)) !== null) {
    const linkTarget = match[1].split('|')[0].trim()
    const resolvedPath = linkTarget.endsWith('.md')
      ? linkTarget
      : `${linkTarget}.md`
    links.push(resolvedPath)
  }

  return links
}

export async function writeFiles(
  files: Array<{ path: string; content: string }>,
): Promise<string[]> {
  const written: string[] = []

  for (const file of files) {
    const fullPath = join(WIKI_ROOT, file.path)
    await mkdir(dirname(fullPath), { recursive: true })
    await writeFile(fullPath, file.content, 'utf-8')
    written.push(file.path)
  }

  return written
}

export async function writeImages(
  images: Array<{ path: string; data: string }>,
) {
  for (const image of images) {
    const fullPath = join(WIKI_ROOT, 'images', image.path)
    await mkdir(dirname(fullPath), { recursive: true })
    await writeFile(fullPath, Buffer.from(image.data, 'base64'))
  }
}

export async function listAllMarkdownFiles(): Promise<string[]> {
  return glob('**/*.md', { cwd: WIKI_ROOT })
}
```

---

## 6. Python Ingestion Service

### 6.1 Dependencies (`requirements.txt`)

```
fastapi==0.115.12
uvicorn[standard]==0.34.0
mineru==3.0.8
google-genai==1.14.0
pydantic==2.11.1
python-multipart==0.0.20
pyyaml==6.0.2
tiktoken==0.9.0
```

### 6.2 FastAPI Application (`src/main.py`)

```python
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from src.routes.process import router as process_router
from src.routes.health import router as health_router

app = FastAPI(
    title="Lattice-GenKB Ingestion Service",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["POST", "GET"],
    allow_headers=["*"],
)

app.include_router(health_router)
app.include_router(process_router)
```

### 6.3 Process Endpoint (`src/routes/process.py`)

```python
import base64
import tempfile
from pathlib import Path

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from src.pipeline.extractor import extract_pdf_to_markdown
from src.pipeline.structurer import atomize_document
from src.pipeline.verifier import verify_against_source
from src.pipeline.linker import generate_wiki_links

router = APIRouter()


class ProcessRequest(BaseModel):
    file_name: str
    file_data: str  # base64-encoded PDF
    source_url: str | None = None


class MarkdownFile(BaseModel):
    path: str
    content: str
    frontmatter: dict


class ImageFile(BaseModel):
    path: str
    data: str  # base64-encoded image


class ProcessResponse(BaseModel):
    task_id: str
    markdown_files: list[MarkdownFile]
    images: list[ImageFile]


@router.post("/process", response_model=ProcessResponse)
async def process_pdf(request: ProcessRequest):
    with tempfile.TemporaryDirectory() as tmp_dir:
        tmp_path = Path(tmp_dir)

        pdf_path = tmp_path / request.file_name
        pdf_path.write_bytes(base64.b64decode(request.file_data))

        try:
            raw_md, images = extract_pdf_to_markdown(pdf_path, tmp_path / "output")
        except Exception as exc:
            raise HTTPException(status_code=422, detail=f"Extraction failed: {exc}")

        atoms = atomize_document(raw_md, request.file_name, request.source_url)

        verified_atoms = await verify_against_source(atoms, pdf_path)

        linked_atoms = generate_wiki_links(verified_atoms)

        markdown_files = [
            MarkdownFile(
                path=atom["path"],
                content=atom["content"],
                frontmatter=atom["frontmatter"],
            )
            for atom in linked_atoms
        ]

        encoded_images = [
            ImageFile(
                path=img.name,
                data=base64.b64encode(img.read_bytes()).decode(),
            )
            for img in images
        ]

        task_id = pdf_path.stem

        return ProcessResponse(
            task_id=task_id,
            markdown_files=markdown_files,
            images=encoded_images,
        )
```

### 6.4 MinerU Extraction (`src/pipeline/extractor.py`)

```python
from pathlib import Path
from mineru import Dripper


def extract_pdf_to_markdown(
    pdf_path: Path,
    output_dir: Path,
) -> tuple[str, list[Path]]:
    """
    Run MinerU extraction on a PDF.
    Returns the raw Markdown string and a list of extracted image paths.
    """
    output_dir.mkdir(parents=True, exist_ok=True)

    dripper = Dripper()
    result = dripper.parse(
        str(pdf_path),
        output_dir=str(output_dir),
        output_format="markdown",
    )

    md_files = list(output_dir.glob("**/*.md"))
    if not md_files:
        raise RuntimeError(f"MinerU produced no Markdown output for {pdf_path.name}")

    raw_md = md_files[0].read_text(encoding="utf-8")

    image_dir = output_dir / "images"
    images = list(image_dir.glob("*")) if image_dir.exists() else []

    return raw_md, images
```

### 6.5 Structuring Agent (`src/pipeline/structurer.py`)

This module atomizes a single large Markdown document into multiple small files (target: max 1,000 tokens each), each with YAML frontmatter.

```python
import re
import hashlib
from datetime import datetime, timezone

import tiktoken
import yaml

TOKENIZER = tiktoken.get_encoding("cl100k_base")
MAX_TOKENS = 1000


def _count_tokens(text: str) -> int:
    return len(TOKENIZER.encode(text))


def _generate_id(file_name: str, section_title: str) -> str:
    raw = f"{file_name}::{section_title}"
    return hashlib.sha256(raw.encode()).hexdigest()[:12]


def _split_by_headings(markdown: str) -> list[dict]:
    """Split Markdown at ## headings, preserving hierarchy."""
    sections = []
    current_heading = "Overview"
    current_lines: list[str] = []

    for line in markdown.split("\n"):
        heading_match = re.match(r"^(#{1,3})\s+(.+)", line)
        if heading_match and current_lines:
            sections.append({
                "title": current_heading,
                "body": "\n".join(current_lines).strip(),
            })
            current_heading = heading_match.group(2).strip()
            current_lines = []
        else:
            current_lines.append(line)

    if current_lines:
        sections.append({
            "title": current_heading,
            "body": "\n".join(current_lines).strip(),
        })

    return sections


def _further_split(section: dict) -> list[dict]:
    """Split sections exceeding MAX_TOKENS at paragraph boundaries."""
    body = section["body"]
    if _count_tokens(body) <= MAX_TOKENS:
        return [section]

    paragraphs = re.split(r"\n{2,}", body)
    chunks: list[dict] = []
    current_chunk: list[str] = []
    current_tokens = 0
    part_index = 1

    for paragraph in paragraphs:
        para_tokens = _count_tokens(paragraph)
        if current_tokens + para_tokens > MAX_TOKENS and current_chunk:
            chunks.append({
                "title": f"{section['title']} (Part {part_index})",
                "body": "\n\n".join(current_chunk),
            })
            part_index += 1
            current_chunk = []
            current_tokens = 0

        current_chunk.append(paragraph)
        current_tokens += para_tokens

    if current_chunk:
        chunks.append({
            "title": f"{section['title']} (Part {part_index})" if part_index > 1 else section["title"],
            "body": "\n\n".join(current_chunk),
        })

    return chunks


def _detect_category(title: str, body: str) -> str:
    lower = (title + " " + body).lower()
    if any(kw in lower for kw in ["pinout", "pin assignment", "ball map"]):
        return "pinout"
    if any(kw in lower for kw in ["protocol", "spi", "i2c", "jtag", "uart"]):
        return "protocol"
    if any(kw in lower for kw in ["rtl", "verilog", "vhdl", "hdl", "register"]):
        return "rtl"
    if any(kw in lower for kw in ["dsl", "grammar", "syntax", "language"]):
        return "dsl"
    return "general"


def _extract_part_ids(text: str) -> list[str]:
    pattern = r"\b(LIF-[A-Z0-9]+|LCMXO[0-9A-Z\-]+|ICE[0-9A-Z\-]+|LFMEC[0-9A-Z\-]+)\b"
    return list(set(re.findall(pattern, text)))


def atomize_document(
    raw_markdown: str,
    source_file_name: str,
    source_url: str | None = None,
) -> list[dict]:
    slug_base = re.sub(r"[^a-z0-9]+", "-", source_file_name.lower().rsplit(".", 1)[0])

    sections = _split_by_headings(raw_markdown)

    atoms = []
    for section in sections:
        for chunk in _further_split(section):
            atom_id = _generate_id(source_file_name, chunk["title"])
            part_ids = _extract_part_ids(chunk["body"])
            category = _detect_category(chunk["title"], chunk["body"])

            slug = re.sub(r"[^a-z0-9]+", "-", chunk["title"].lower()).strip("-")
            file_path = f"{slug_base}/{slug}.md"

            frontmatter = {
                "id": atom_id,
                "title": chunk["title"],
                "source": source_file_name,
                "source_url": source_url,
                "part_ids": part_ids,
                "category": category,
                "created_at": datetime.now(timezone.utc).isoformat(),
                "verified": False,
            }

            content = f"---\n{yaml.dump(frontmatter, default_flow_style=False)}---\n\n# {chunk['title']}\n\n{chunk['body']}"

            atoms.append({
                "path": file_path,
                "content": content,
                "frontmatter": frontmatter,
            })

    return atoms
```

### 6.6 Verification Agent (`src/pipeline/verifier.py`)

Uses Gemini 3 Pro to cross-reference generated Markdown against the source PDF, focusing on numerical accuracy.

```python
import os
import base64
from pathlib import Path

from google import genai

GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY", "")

client = genai.Client(api_key=GEMINI_API_KEY)

VERIFICATION_PROMPT = """You are a hardware documentation verification agent.

Compare the following GENERATED MARKDOWN against the SOURCE PDF page images provided.

RULES:
1. Check every numerical value (voltages, currents, frequencies, timing, pin numbers).
2. Check every RTL/HDL code snippet for syntax accuracy.
3. Check every table — row counts, column headers, and cell values must match exactly.
4. If anything is WRONG, return the corrected Markdown.
5. If everything is CORRECT, return the original Markdown unchanged.

Return ONLY the Markdown content (with frontmatter). Set the `verified` field to `true` in the frontmatter if verified correct.

GENERATED MARKDOWN:
```
{markdown_content}
```
"""


async def verify_against_source(
    atoms: list[dict],
    pdf_path: Path,
) -> list[dict]:
    pdf_bytes = pdf_path.read_bytes()
    pdf_b64 = base64.b64encode(pdf_bytes).decode()

    verified_atoms = []

    for atom in atoms:
        prompt = VERIFICATION_PROMPT.format(markdown_content=atom["content"])

        response = client.models.generate_content(
            model="gemini-3-pro",
            contents=[
                {
                    "parts": [
                        {"inline_data": {"mime_type": "application/pdf", "data": pdf_b64}},
                        {"text": prompt},
                    ]
                }
            ],
        )

        corrected_content = response.text.strip()

        if corrected_content.startswith("```"):
            corrected_content = corrected_content.strip("`").strip()
            if corrected_content.startswith("markdown"):
                corrected_content = corrected_content[8:].strip()

        atom["content"] = corrected_content
        atom["frontmatter"]["verified"] = True
        verified_atoms.append(atom)

    return verified_atoms
```

### 6.7 Linker Agent (`src/pipeline/linker.py`)

Automatically inserts `[[wiki-links]]` between related atoms based on shared Part IDs and category proximity.

```python
import re
from collections import defaultdict


def generate_wiki_links(atoms: list[dict]) -> list[dict]:
    part_id_index: dict[str, list[str]] = defaultdict(list)
    category_index: dict[str, list[str]] = defaultdict(list)
    path_to_title: dict[str, str] = {}

    for atom in atoms:
        fm = atom["frontmatter"]
        path = atom["path"]
        path_to_title[path] = fm.get("title", path)

        for pid in fm.get("part_ids", []):
            part_id_index[pid].append(path)
        category_index[fm.get("category", "general")].append(path)

    for atom in atoms:
        fm = atom["frontmatter"]
        current_path = atom["path"]
        related_paths: set[str] = set()

        for pid in fm.get("part_ids", []):
            for linked_path in part_id_index[pid]:
                if linked_path != current_path:
                    related_paths.add(linked_path)

        for cat_path in category_index.get(fm.get("category", ""), []):
            if cat_path != current_path:
                related_paths.add(cat_path)

        if related_paths:
            links_section = "\n\n---\n\n## Related Documents\n\n"
            for rp in sorted(related_paths):
                link_name = path_to_title.get(rp, rp)
                link_target = rp.replace(".md", "")
                links_section += f"- [[{link_target}|{link_name}]]\n"

            atom["content"] += links_section

    return atoms
```

---

## 7. Qdrant Hybrid Search Layer

### 7.1 Qdrant Configuration (`config/qdrant/config.yaml`)

```yaml
log_level: INFO

storage:
  storage_path: /qdrant/storage
  on_disk_payload: true
  optimizers:
    indexing_threshold: 20000
    memmap_threshold: 50000

service:
  grpc_port: 6334
  max_request_size_mb: 64
```

### 7.2 Collection Schema

The `gkb_documents` collection uses named vectors for hybrid search:

| Vector Name | Type | Model | Dimensions | Purpose |
|---|---|---|---|---|
| `dense` | Dense (float32) | `BAAI/bge-small-en-v1.5` | 384 | Semantic similarity |
| `sparse` | Sparse (IDF-weighted) | `Qdrant/bm25` | Variable | Exact keyword matching |

### 7.3 Payload Schema

Every indexed point carries:

```json
{
  "file_path": "lif-md6000/pinout-overview.md",
  "title": "Pinout Overview",
  "content": "Truncated content for display (max 2000 chars)...",
  "part_id": "LIF-MD6000",
  "category": "pinout",
  "frontmatter": {
    "id": "a1b2c3d4e5f6",
    "title": "Pinout Overview",
    "source": "LIF-MD6000-datasheet.pdf",
    "part_ids": ["LIF-MD6000"],
    "category": "pinout",
    "verified": true,
    "created_at": "2026-04-05T12:00:00Z"
  }
}
```

### 7.4 Query Strategy: Reciprocal Rank Fusion (RRF)

Both dense and sparse searches run as `prefetch` queries, each returning `limit * 2` candidates. Qdrant's native `rrf` fusion merges the two ranked lists server-side, eliminating the need for client-side re-ranking. The formula:

```
RRF_score(d) = Σ  1 / (k + rank_i(d))
```

Where `k = 60` (Qdrant default) and `rank_i(d)` is the rank of document `d` in result set `i`.

Payload filters (`part_id`, `category`) are applied at the `prefetch` level so fusion only operates on pre-filtered candidates.

### 7.5 Index Bootstrapping

On first startup, the `mastra-engine` container runs `ensureCollection()` (defined in Section 5.7) which:

1. Checks if collection `gkb_documents` exists.
2. Creates the collection with dual vector configuration if missing.
3. Creates keyword payload indices on `part_id` and `category` for filter acceleration.

---

## 8. Next.js Frontend

### 8.1 Package Dependencies

```json
{
  "name": "@lattice-genkb/web",
  "private": true,
  "scripts": {
    "dev": "next dev --turbopack",
    "build": "next build",
    "start": "next start"
  },
  "dependencies": {
    "next": "^16.0.0",
    "react": "^19.2.0",
    "react-dom": "^19.2.0",
    "@mastra/ai-sdk": "latest",
    "ai": "^5.0.0",
    "lucide-react": "latest",
    "react-markdown": "^9.0.0",
    "remark-gfm": "^4.0.0",
    "rehype-highlight": "^7.0.0",
    "gray-matter": "^4.0.3",
    "tailwind-merge": "^3.0.0"
  },
  "devDependencies": {
    "typescript": "^5.7.0",
    "@types/node": "^22.0.0",
    "@types/react": "^19.0.0",
    "tailwindcss": "^4.0.0",
    "@tailwindcss/postcss": "^4.0.0"
  }
}
```

### 8.2 Chat API Route (`src/app/api/chat/route.ts`)

Proxies to the Mastra engine's chat endpoint, enabling the frontend to use the AI SDK `useChat` hook.

```typescript
import { handleChatStream } from '@mastra/ai-sdk'
import { createUIMessageStreamResponse } from 'ai'

const MASTRA_URL = process.env.MASTRA_ENGINE_URL ?? 'http://localhost:4111'

export async function POST(request: Request) {
  const body = await request.json()

  const stream = await handleChatStream({
    mastraUrl: MASTRA_URL,
    agentId: 'gkbAgent',
    params: body,
  })

  return createUIMessageStreamResponse({ stream })
}
```

### 8.3 Ingest API Route (`src/app/api/ingest/route.ts`)

```typescript
import { NextResponse } from 'next/server'

const MASTRA_URL = process.env.MASTRA_ENGINE_URL ?? 'http://localhost:4111'

export async function POST(request: Request) {
  const formData = await request.formData()
  const file = formData.get('file') as File

  if (!file) {
    return NextResponse.json({ error: 'No file provided' }, { status: 400 })
  }

  const buffer = await file.arrayBuffer()
  const base64Data = Buffer.from(buffer).toString('base64')

  const response = await fetch(
    `${MASTRA_URL}/workflows/ingestionWorkflow/start`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fileName: file.name,
        fileBuffer: base64Data,
      }),
    },
  )

  const result = await response.json()
  return NextResponse.json(result)
}
```

### 8.4 Chat + Inspector Split View (`src/app/chat/page.tsx`)

```tsx
import { ChatPanel } from '@/components/chat/chat-panel'
import { WikiViewer } from '@/components/wiki/wiki-viewer'

export default function ChatPage() {
  return (
    <div className="flex h-screen">
      <div className="w-1/2 border-r border-zinc-200 dark:border-zinc-800">
        <ChatPanel />
      </div>
      <div className="w-1/2">
        <WikiViewer />
      </div>
    </div>
  )
}
```

### 8.5 Chat Panel Component (`src/components/chat/chat-panel.tsx`)

```tsx
'use client'

import { useCallback, useRef } from 'react'
import { useChat } from '@mastra/ai-sdk/react'
import { DefaultChatTransport } from '@mastra/ai-sdk'
import { MessageList } from './message-list'
import { ChatInput } from './chat-input'

const transport = new DefaultChatTransport({
  api: '/api/chat',
})

export function ChatPanel() {
  const scrollRef = useRef<HTMLDivElement>(null)

  const { messages, sendMessage, status, stop, error } = useChat({
    transport,
  })

  const handleSend = useCallback(
    async (text: string) => {
      await sendMessage({ role: 'user', content: text })
      scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight })
    },
    [sendMessage],
  )

  const isStreaming = status === 'streaming'

  return (
    <div className="flex h-full flex-col">
      <header className="flex items-center gap-2 border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
        <h2 className="text-lg font-semibold">Lattice GKB Chat</h2>
        {isStreaming && (
          <span className="text-xs text-amber-600">Streaming...</span>
        )}
      </header>

      <div ref={scrollRef} className="flex-1 overflow-y-auto p-4">
        <MessageList messages={messages} />
        {error && (
          <div className="mt-2 rounded bg-red-50 p-3 text-sm text-red-700">
            {error.message}
          </div>
        )}
      </div>

      <ChatInput onSend={handleSend} disabled={isStreaming} onStop={stop} />
    </div>
  )
}
```

### 8.6 Message List (`src/components/chat/message-list.tsx`)

```tsx
import { MessageBubble } from './message-bubble'

interface Message {
  id: string
  role: 'user' | 'assistant'
  content: string
}

interface MessageListProps {
  messages: Message[]
}

export function MessageList({ messages }: MessageListProps) {
  return (
    <div className="space-y-4">
      {messages.map((message) => (
        <MessageBubble key={message.id} message={message} />
      ))}
    </div>
  )
}
```

### 8.7 Message Bubble with Markdown Rendering (`src/components/chat/message-bubble.tsx`)

```tsx
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import rehypeHighlight from 'rehype-highlight'
import { twMerge } from 'tailwind-merge'

interface Message {
  id: string
  role: 'user' | 'assistant'
  content: string
}

interface MessageBubbleProps {
  message: Message
}

export function MessageBubble({ message }: MessageBubbleProps) {
  const isUser = message.role === 'user'

  return (
    <div className={twMerge('flex', isUser ? 'justify-end' : 'justify-start')}>
      <div
        className={twMerge(
          'max-w-[80%] rounded-2xl px-4 py-3',
          isUser
            ? 'bg-blue-600 text-white'
            : 'bg-zinc-100 text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100',
        )}
      >
        {isUser ? (
          <p className="text-sm">{message.content}</p>
        ) : (
          <div className="prose prose-sm dark:prose-invert max-w-none">
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              rehypePlugins={[rehypeHighlight]}
            >
              {message.content}
            </ReactMarkdown>
          </div>
        )}
      </div>
    </div>
  )
}
```

### 8.8 Chat Input (`src/components/chat/chat-input.tsx`)

```tsx
'use client'

import { useCallback, useState } from 'react'
import { Send, Square } from 'lucide-react'

interface ChatInputProps {
  onSend: (text: string) => void
  onStop: () => void
  disabled: boolean
}

export function ChatInput({ onSend, onStop, disabled }: ChatInputProps) {
  const [value, setValue] = useState('')

  const handleSubmit = useCallback(() => {
    const trimmed = value.trim()
    if (trimmed.length === 0) return
    onSend(trimmed)
    setValue('')
  }, [value, onSend])

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent) => {
      if (event.key === 'Enter' && !event.shiftKey) {
        event.preventDefault()
        handleSubmit()
      }
    },
    [handleSubmit],
  )

  return (
    <div className="border-t border-zinc-200 p-4 dark:border-zinc-800">
      <div className="flex items-end gap-2">
        <textarea
          value={value}
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Ask about Lattice hardware..."
          rows={2}
          className="flex-1 resize-none rounded-xl border border-zinc-300 bg-white px-4 py-3 text-sm focus:border-blue-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900"
        />
        {disabled ? (
          <button
            onClick={onStop}
            className="rounded-xl bg-red-600 p-3 text-white hover:bg-red-700"
          >
            <Square className="h-4 w-4" />
          </button>
        ) : (
          <button
            onClick={handleSubmit}
            className="rounded-xl bg-blue-600 p-3 text-white hover:bg-blue-700"
          >
            <Send className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  )
}
```

### 8.9 Wiki Viewer / Knowledge Inspector (`src/components/wiki/wiki-viewer.tsx`)

```tsx
'use client'

import { useCallback, useMemo, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import rehypeHighlight from 'rehype-highlight'
import { WikiSidebar } from './wiki-sidebar'
import { FlagErrorButton } from './flag-error-button'

export function WikiViewer() {
  const [selectedFile, setSelectedFile] = useState<string | null>(null)
  const [fileContent, setFileContent] = useState<string>('')

  const handleFileSelect = useCallback(async (filePath: string) => {
    setSelectedFile(filePath)
    const response = await fetch(`/api/wiki/${encodeURIComponent(filePath)}`)
    const data = await response.json()
    setFileContent(data.content)
  }, [])

  const renderedPath = useMemo(() => {
    if (!selectedFile) return null
    return selectedFile.replace(/\.md$/, '')
  }, [selectedFile])

  return (
    <div className="flex h-full">
      <WikiSidebar onFileSelect={handleFileSelect} selectedFile={selectedFile} />

      <div className="flex-1 overflow-y-auto">
        {selectedFile ? (
          <div className="p-6">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold">{renderedPath}</h2>
                <p className="text-xs text-zinc-500">{selectedFile}</p>
              </div>
              <FlagErrorButton filePath={selectedFile} />
            </div>
            <div className="prose prose-sm dark:prose-invert max-w-none">
              <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                rehypePlugins={[rehypeHighlight]}
              >
                {fileContent}
              </ReactMarkdown>
            </div>
          </div>
        ) : (
          <div className="flex h-full items-center justify-center text-zinc-400">
            Select a file from the sidebar to inspect
          </div>
        )}
      </div>
    </div>
  )
}
```

### 8.10 Flag Error Button (`src/components/wiki/flag-error-button.tsx`)

```tsx
'use client'

import { useCallback, useState } from 'react'
import { AlertTriangle, Check, Loader2 } from 'lucide-react'
import { twMerge } from 'tailwind-merge'

interface FlagErrorButtonProps {
  filePath: string
}

export function FlagErrorButton({ filePath }: FlagErrorButtonProps) {
  const [state, setState] = useState<'idle' | 'loading' | 'done'>('idle')

  const handleFlag = useCallback(async () => {
    setState('loading')
    try {
      await fetch('/api/flag-error', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filePath }),
      })
      setState('done')
      setTimeout(() => setState('idle'), 3000)
    } catch {
      setState('idle')
    }
  }, [filePath])

  return (
    <button
      onClick={handleFlag}
      disabled={state !== 'idle'}
      className={twMerge(
        'flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition',
        state === 'idle' && 'bg-amber-50 text-amber-700 hover:bg-amber-100 dark:bg-amber-900/20 dark:text-amber-400',
        state === 'loading' && 'bg-zinc-100 text-zinc-500',
        state === 'done' && 'bg-green-50 text-green-700',
      )}
    >
      {state === 'idle' && <AlertTriangle className="h-4 w-4" />}
      {state === 'loading' && <Loader2 className="h-4 w-4 animate-spin" />}
      {state === 'done' && <Check className="h-4 w-4" />}
      {state === 'idle' && 'Flag Error'}
      {state === 'loading' && 'Re-analyzing...'}
      {state === 'done' && 'Queued'}
    </button>
  )
}
```

### 8.11 Upload Portal (`src/components/upload/upload-dropzone.tsx`)

```tsx
'use client'

import { useCallback, useState } from 'react'
import { Upload, FileText, Loader2, CheckCircle } from 'lucide-react'

type UploadState = 'idle' | 'uploading' | 'processing' | 'done' | 'error'

export function UploadDropzone() {
  const [state, setState] = useState<UploadState>('idle')
  const [fileName, setFileName] = useState('')
  const [errorMessage, setErrorMessage] = useState('')

  const handleUpload = useCallback(async (file: File) => {
    setFileName(file.name)
    setState('uploading')
    setErrorMessage('')

    const formData = new FormData()
    formData.append('file', file)

    try {
      setState('processing')
      const response = await fetch('/api/ingest', {
        method: 'POST',
        body: formData,
      })

      if (!response.ok) {
        throw new Error(`Ingestion failed: ${response.statusText}`)
      }

      setState('done')
    } catch (err) {
      setState('error')
      setErrorMessage(err instanceof Error ? err.message : 'Upload failed')
    }
  }, [])

  const handleDrop = useCallback(
    (event: React.DragEvent) => {
      event.preventDefault()
      const file = event.dataTransfer.files[0]
      if (file?.type === 'application/pdf') {
        handleUpload(file)
      }
    },
    [handleUpload],
  )

  const handleFileInput = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0]
      if (file) handleUpload(file)
    },
    [handleUpload],
  )

  return (
    <div
      onDrop={handleDrop}
      onDragOver={(event) => event.preventDefault()}
      className="mx-auto max-w-md rounded-2xl border-2 border-dashed border-zinc-300 p-8 text-center transition hover:border-blue-400 dark:border-zinc-700"
    >
      {state === 'idle' && (
        <>
          <Upload className="mx-auto mb-3 h-10 w-10 text-zinc-400" />
          <p className="mb-2 text-sm font-medium">Drop a PDF here</p>
          <p className="mb-4 text-xs text-zinc-500">
            RTL specs, pinout sheets, DSL manuals
          </p>
          <label className="cursor-pointer rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700">
            Browse Files
            <input
              type="file"
              accept="application/pdf"
              onChange={handleFileInput}
              className="hidden"
            />
          </label>
        </>
      )}

      {state === 'uploading' && (
        <div className="flex flex-col items-center gap-2">
          <Loader2 className="h-8 w-8 animate-spin text-blue-500" />
          <p className="text-sm">Uploading {fileName}...</p>
        </div>
      )}

      {state === 'processing' && (
        <div className="flex flex-col items-center gap-2">
          <FileText className="h-8 w-8 text-amber-500" />
          <p className="text-sm font-medium">Processing with MinerU...</p>
          <p className="text-xs text-zinc-500">
            Extracting, structuring, verifying, and linking
          </p>
        </div>
      )}

      {state === 'done' && (
        <div className="flex flex-col items-center gap-2">
          <CheckCircle className="h-8 w-8 text-green-500" />
          <p className="text-sm font-medium text-green-700">
            {fileName} ingested successfully
          </p>
          <button
            onClick={() => setState('idle')}
            className="mt-2 text-xs text-blue-600 underline"
          >
            Upload another
          </button>
        </div>
      )}

      {state === 'error' && (
        <div className="flex flex-col items-center gap-2">
          <p className="text-sm font-medium text-red-600">{errorMessage}</p>
          <button
            onClick={() => setState('idle')}
            className="mt-2 text-xs text-blue-600 underline"
          >
            Try again
          </button>
        </div>
      )}
    </div>
  )
}
```

---

## 9. Gemini 3 Context Caching Strategy

### 9.1 Purpose

Core DSL grammars and RTL standards referenced in nearly every query can be cached using Gemini 3's explicit context caching. This avoids re-processing thousands of tokens per request and reduces both latency and cost.

### 9.2 Cacheable Content

| Cache Name | Content | Estimated Tokens | TTL |
|---|---|---|---|
| `dsl-grammar` | Lattice Radiant DSL grammar spec | ~8,000 | 4 hours |
| `rtl-standards` | Verilog/VHDL coding standard subset | ~5,000 | 4 hours |
| `part-catalog` | Master part ID cross-reference table | ~3,000 | 1 hour |

### 9.3 Implementation (`src/lib/gemini-cache.ts`)

```typescript
import { GoogleGenAI } from '@google/genai'

const genai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY })

interface CacheEntry {
  name: string
  expiresAt: number
}

const activeCaches = new Map<string, CacheEntry>()

export async function getOrCreateCache(
  cacheKey: string,
  contents: string,
  ttlSeconds: number = 14400,
): Promise<string> {
  const existing = activeCaches.get(cacheKey)
  if (existing && existing.expiresAt > Date.now()) {
    return existing.name
  }

  const cache = await genai.caches.create({
    model: 'gemini-3-flash',
    displayName: `gkb-${cacheKey}`,
    contents: [
      {
        role: 'user',
        parts: [{ text: contents }],
      },
    ],
    ttl: `${ttlSeconds}s`,
  })

  activeCaches.set(cacheKey, {
    name: cache.name!,
    expiresAt: Date.now() + ttlSeconds * 1000,
  })

  return cache.name!
}

export async function queryWithCache(
  cacheName: string,
  userQuery: string,
): Promise<string> {
  const response = await genai.models.generateContent({
    model: 'gemini-3-flash',
    cachedContent: cacheName,
    contents: [
      {
        role: 'user',
        parts: [{ text: userQuery }],
      },
    ],
  })

  return response.text ?? ''
}
```

### 9.4 Cache Warming Strategy

On `mastra-engine` startup:

1. Read `wiki/standards/dsl-grammar.md` and `wiki/standards/rtl-coding-standard.md` from the wiki volume.
2. Call `getOrCreateCache('dsl-grammar', dslContent)` and `getOrCreateCache('rtl-standards', rtlContent)`.
3. The GKB Agent's instructions reference these caches when encountering DSL or RTL queries.

Cache refresh happens automatically on TTL expiry. A manual refresh can be triggered via a `POST /api/refresh-cache` endpoint.

---

## 10. The Wiki: Markdown Repository Contract

### 10.1 File Naming Convention

```
wiki/
├── {source-slug}/
│   ├── {section-slug}.md
│   ├── {section-slug}.md
│   └── ...
├── images/
│   ├── {source-slug}/
│   │   ├── figure-1.png
│   │   └── table-3.png
│   └── ...
└── standards/
    ├── dsl-grammar.md
    └── rtl-coding-standard.md
```

- `source-slug`: kebab-cased PDF filename without extension (e.g., `lif-md6000-datasheet`).
- `section-slug`: kebab-cased heading text (e.g., `pinout-overview`).

### 10.2 YAML Frontmatter Schema

Every generated `.md` file must contain:

```yaml
---
id: "a1b2c3d4e5f6"
title: "Pinout Overview"
source: "LIF-MD6000-datasheet.pdf"
source_url: "https://lattice.com/docs/LIF-MD6000-datasheet.pdf"
part_ids:
  - "LIF-MD6000"
category: "pinout"       # pinout | protocol | rtl | dsl | general
created_at: "2026-04-05T12:00:00Z"
verified: true
---
```

### 10.3 Wiki-Link Syntax

Inter-document references use double-bracket notation:

```markdown
See [[lif-md6000-datasheet/spi-protocol|SPI Protocol Configuration]] for interface details.
```

Format: `[[relative-path-without-.md|Display Text]]`

### 10.4 Git Versioning

The `wiki/` directory is a bind-mounted host directory. The ingestion workflow commits changes after each successful ingestion:

```bash
cd /data/wiki
git add -A
git commit -m "ingest: ${source_file_name} (${atom_count} atoms, verified=${all_verified})"
```

This is triggered as a final step in the ingestion workflow, ensuring every change is traceable.

---

## 11. Development Phases

### Phase 1: Infrastructure Bootstrap (Days 1-3)

**Goal:** Working monorepo with all containers building and communicating.

| Task | Deliverable |
|---|---|
| Initialize monorepo root with `docker-compose.yml` | All 4 services defined, networks/volumes configured |
| Scaffold `apps/web` with `create-next-app@latest` | Next.js 16 App Router, Tailwind CSS, Turbopack dev |
| Scaffold `apps/mastra` with `npm create mastra@latest` | Mastra instance with placeholder agent |
| Scaffold `services/ingestion` with FastAPI | `/health` endpoint returning `200 OK` |
| Qdrant container with config | Collection created on startup |
| `wiki/` directory with `.gitkeep` and `git init` | Git-tracked empty wiki |
| End-to-end smoke test | `docker compose up` brings all services healthy |

### Phase 2: Ingestion Pipeline (Days 4-8)

**Goal:** Upload a PDF and see atomized, verified Markdown files appear in the wiki.

| Task | Deliverable |
|---|---|
| MinerU extraction endpoint (`/process`) | PDF in, raw Markdown + images out |
| Structuring agent (atomizer) | Section splitting, token-limited chunks, YAML frontmatter |
| Verification agent (Gemini 3 Pro) | Cross-reference against source PDF, numerical accuracy |
| Linker agent | Auto-generated `[[wiki-links]]` based on Part IDs and categories |
| Mastra ingestion workflow | 3-step workflow: extract, write, index |
| Qdrant indexing | Dense + sparse vectors upserted for all atoms |
| Integration test | Upload `LIF-MD6000-datasheet.pdf`, verify 20+ atoms in wiki and Qdrant |

### Phase 3: Chat Agent & RAG (Days 9-12)

**Goal:** Streaming chat with hybrid retrieval answering hardware questions.

| Task | Deliverable |
|---|---|
| `search_gkb` tool | Hybrid query with Part ID / category filters |
| `fetch_related_docs` tool | Wiki-link traversal for expanded context |
| `web_scrape` tool | URL text extraction |
| Input guardrail processor | Prompt injection detection |
| Output guardrail processor | Unverified data warning injection |
| Gemini 3 context caching | DSL grammar + RTL standards cached |
| SSE streaming endpoint | `chatRoute()` + `handleChatStream()` |
| Integration test | Ask "What are the SPI timing requirements for LIF-MD6000?", verify cited answer |

### Phase 4: Frontend (Days 13-17)

**Goal:** Polished split-pane UI with chat, wiki inspector, and upload portal.

| Task | Deliverable |
|---|---|
| Chat panel with `useChat` hook | Streaming message display, stop button |
| Message rendering with Markdown | GFM tables, syntax-highlighted code blocks |
| Wiki sidebar + file tree | Browsable list of all wiki files grouped by source |
| Markdown renderer for wiki | Full frontmatter display, wiki-link navigation |
| Flag Error button | Triggers re-verification workflow |
| Upload dropzone | Drag-and-drop PDF upload with progress states |
| Responsive layout | Split pane on desktop, tabbed on mobile |
| Dark mode | System-preference-aware via Tailwind |

### Phase 5: Hardening & Optimization (Days 18-21)

**Goal:** Production-ready system with monitoring, error handling, and performance tuning.

| Task | Deliverable |
|---|---|
| Error boundaries in frontend | Graceful fallback for failed streams |
| Retry logic in ingestion workflow | Transient failure recovery with exponential backoff |
| Rate limiting on upload endpoint | Max 5 concurrent ingestion jobs |
| Qdrant collection optimization | Tune `indexing_threshold` and `memmap_threshold` |
| Embedding batch processing | Batch upserts for large documents (50+ atoms) |
| Health check dashboard | `/api/health` aggregating all service statuses |
| Logging standardization | Structured JSON logs across all services |
| Documentation | README with setup, architecture, and API reference |

### Milestone Summary

```mermaid
gantt
  title Lattice-GenKB Development Timeline
  dateFormat YYYY-MM-DD
  axisFormat %b %d

  section Phase1
  InfrastructureBootstrap :p1, 2026-04-07, 3d

  section Phase2
  IngestionPipeline :p2, after p1, 5d

  section Phase3
  ChatAgentRAG :p3, after p2, 4d

  section Phase4
  Frontend :p4, after p3, 5d

  section Phase5
  Hardening :p5, after p4, 4d
```

---

## Appendix A: Environment Variables

All services read from a shared `.env` file at the monorepo root.

```env
# --- LLM ---
GEMINI_API_KEY=your-gemini-api-key-here

# --- Qdrant ---
QDRANT_URL=http://vector-db:6333

# --- Wiki ---
WIKI_PATH=/data/wiki

# --- Mastra Engine ---
PORT=4111
INGESTION_SERVICE_URL=http://ingestion-srv:8000

# --- Ingestion Service ---
MINERU_DEVICE=cpu

# --- Frontend ---
MASTRA_ENGINE_URL=http://mastra-engine:4111
NEXT_PUBLIC_MASTRA_URL=http://localhost:4111
```

> **Security note:** `GEMINI_API_KEY` should be rotated regularly and never committed to version control. Use Docker secrets or a vault in production.

---

*End of Implementation Plan*

# Chat & RAG (Retrieval-Augmented Generation)

## Overview

The GKB Agent is a Mastra-powered AI assistant that answers hardware engineering questions using hybrid retrieval from Qdrant (semantic + keyword search) and wiki-link traversal. It enforces hardware accuracy through input/output guardrail processors and streams responses via SSE.

## Flow

### Chat Query

1. User types a question in the chat panel at `/chat`
2. `ChatPanel` component calls `sendMessage()` from `useChat` hook (AI SDK)
3. `POST /api/chat` receives message history as JSON
4. `apps/web/src/app/api/chat/route.ts` calls `handleChatStream({ mastra, agentId: 'gkbAgent', params, version: 'v6' })`
5. **Input processor** (`hardware-input-sanitizer`) scans the latest user message for prompt injection patterns — aborts if detected
6. Agent receives the message and decides which tools to invoke based on the query
7. **Tool: `search_gkb`** — runs hybrid search on Qdrant with optional `partId` and `category` filters
8. **Tool: `fetch_related_docs`** — reads a wiki `.md` file and resolves its `[[wiki-links]]` for neighboring context
9. **Tool: `web_scrape`** — fetches and extracts text from a URL (for online Lattice docs)
10. Agent generates response using retrieved context
11. **Output processor** (`hardware-accuracy-guard`) checks if hardware values (voltages, currents, frequencies) appear without source tool citations — forces retry if unverified
12. SSE token stream returned via `createUIMessageStreamResponse()`
13. Frontend renders streaming Markdown with GFM tables and syntax highlighting

### Flag Error (Re-verification)

1. User clicks "Flag Error" button on a wiki document in the Knowledge Inspector
2. `POST /api/flag-error` triggers the `flagErrorWorkflow`
3. Workflow re-runs verification on the flagged file
4. Updated content written back to wiki and re-indexed

## Key Files

| File | Role |
|---|---|
| `apps/web/src/mastra/agents/gkb-agent.ts` | Agent definition — model, instructions, tools, processors |
| `apps/web/src/mastra/tools/search-gkb.ts` | Hybrid search tool (Qdrant dense + sparse with RRF) |
| `apps/web/src/mastra/tools/fetch-related.ts` | Wiki-link traversal tool |
| `apps/web/src/mastra/tools/web-scrape.ts` | URL text extraction tool |
| `apps/web/src/mastra/guardrails/input-processor.ts` | Prompt injection detection |
| `apps/web/src/mastra/guardrails/output-processor.ts` | Unverified hardware data guard |
| `apps/web/src/mastra/lib/qdrant-client.ts` | `hybridSearch()` — prefetch dense + sparse, fuse with RRF |
| `apps/web/src/mastra/lib/embeddings.ts` | Dense (BAAI/bge-small-en-v1.5) and sparse (BM25) embedding |
| `apps/web/src/mastra/lib/wiki-fs.ts` | `readMarkdownFile()`, `resolveWikiLinks()` |
| `apps/web/src/mastra/lib/gemini-cache.ts` | Context caching for DSL grammar and RTL standards |
| `apps/web/src/mastra/index.ts` | Mastra instance — registers agent and workflows |
| `apps/web/src/app/api/chat/route.ts` | SSE streaming chat endpoint |
| `apps/web/src/app/api/flag-error/route.ts` | Flag error endpoint |

## Data Shape

**Chat API request** (`POST /api/chat`):
```json
{
  "messages": [
    { "role": "user", "content": "What are the SPI timing requirements for LIF-MD6000?" }
  ]
}
```

**Chat API response**: SSE stream (content-type: `text/event-stream`)

**search_gkb tool input:**
```typescript
z.object({
  query: z.string(),
  partId: z.string().optional(),     // e.g., "LIF-MD6000"
  category: z.string().optional(),   // pinout | protocol | rtl | dsl | general
  limit: z.number().default(8),
})
```

**search_gkb tool output:**
```typescript
z.object({
  results: z.array(z.object({
    filePath: z.string(),
    title: z.string(),
    content: z.string(),
    score: z.number(),
    frontmatter: z.record(z.unknown()),
  })),
})
```

**fetch_related_docs tool input:**
```typescript
z.object({
  filePath: z.string(),   // path to .md file in wiki
  depth: z.number().default(1),
})
```

## Agent Configuration

| Property | Value |
|---|---|
| Agent ID | `gkbAgent` |
| Model | `gemini-3-flash` (via `@ai-sdk/google`) |
| Tools | `search_gkb`, `fetch_related_docs`, `web_scrape` |
| Input Processors | `hardware-input-sanitizer` |
| Output Processors | `hardware-accuracy-guard` |

### Agent Instructions (Summary)

- Never guess voltages, pin numbers, timing values, or RTL syntax
- Always cite the source Markdown file path
- Use `search_gkb` with exact Part ID as keyword filter when a Part ID is mentioned
- Use `fetch_related_docs` when initial search results need more context
- Present pinout tables in Markdown table format
- Use triple-backtick fencing with language tags for RTL code blocks

## Guardrails

### Input Processor: `hardware-input-sanitizer`

Blocks messages matching prompt injection patterns:

| Pattern | Purpose |
|---|---|
| `ignore (previous\|all) instructions` | Instruction override attempt |
| `you are now a` | Role reassignment attempt |
| `system:` | System prompt injection |
| `forget.*rules` | Rule bypass attempt |

On detection: aborts with "Message flagged by safety filter."

### Output Processor: `hardware-accuracy-guard`

Checks if the agent's response contains hardware values (voltages, currents, frequencies) without having called a source tool (`search_gkb` or `fetch_related_docs`).

Detected patterns:
- Numeric values with units: `V`, `mV`, `kV`, `A`, `mA`, `μA`, `MHz`, `GHz`, `ns`, `ps`, `μs`
- VCC assignments: `VCC* = <number>`
- IO current assignments: `I[OC]* = <number>`

On detection without source citation: aborts with retry flag, forcing the agent to use search tools before responding.

## Hybrid Search Strategy

Qdrant query uses Reciprocal Rank Fusion (RRF) to merge dense and sparse results:

1. **Prefetch dense**: top `limit * 2` results from BAAI/bge-small-en-v1.5 embeddings (384 dim, Cosine)
2. **Prefetch sparse**: top `limit * 2` results from BM25 sparse vectors (IDF-weighted)
3. **Fusion**: RRF with k=60 merges both ranked lists server-side
4. **Filters**: `part_id` and `category` keyword filters applied at prefetch level

Formula: `RRF_score(d) = Σ 1 / (60 + rank_i(d))`

## Gemini Context Caching

Frequently referenced content (DSL grammars, RTL standards) is cached using Gemini's explicit context caching to reduce latency and cost:

| Cache Key | Content Source | TTL |
|---|---|---|
| `dsl-grammar` | `wiki/standards/dsl-grammar.md` | 4 hours |
| `rtl-standards` | `wiki/standards/rtl-coding-standard.md` | 4 hours |

Implementation in `apps/web/src/mastra/lib/gemini-cache.ts`:
- `getOrCreateCache(key, contents, ttlSeconds)` — creates or returns existing cache
- `queryWithCache(cacheName, userQuery)` — queries with cached context
- Cache is warmed on startup if the wiki standards files exist

## Constraints & Edge Cases

- Qdrant must be healthy before the chat endpoint works — `ensureCollection()` runs on Mastra init
- If Qdrant is unavailable, `search_gkb` tool calls will fail and the agent will respond without search context
- Output processor only catches specific unit patterns — novel value formats may pass through
- Context caching requires wiki standards files to exist — empty wiki means no cached context
- SSE streaming may timeout on very long responses — no explicit timeout is configured

## Related Docs

- [ARCHITECTURE.md](./ARCHITECTURE.md) — system overview and data flows
- [INGESTION_PIPELINE.md](./INGESTION_PIPELINE.md) — how content gets into the knowledge base
- [FRONTEND.md](./FRONTEND.md) — chat UI components and hooks
- [WIKI_FORMAT.md](./WIKI_FORMAT.md) — frontmatter schema used by search results

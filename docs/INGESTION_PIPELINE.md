# Ingestion Pipeline

## Overview

The ingestion pipeline converts hardware PDF documents into atomized, verified, cross-linked Markdown files stored in the wiki and indexed in Qdrant for hybrid search. It spans two services: the Mastra workflow orchestrator (embedded in Next.js) and the Python ingestion microservice.

## Flow

1. User uploads a PDF via the upload dropzone on the home page
2. `POST /api/ingest` in Next.js receives the file as `multipart/form-data`
3. `apps/web/src/app/api/ingest/route.ts` base64-encodes the PDF and calls `mastra.getWorkflow('ingestionWorkflow').createRun().start()`
4. **Step 1 — call-ingestion-service**: sends `{ file_name, file_data, source_url }` to Python service at `POST /process`
5. Python service runs 4 pipeline stages sequentially:
   - **Extraction** (MinerU): PDF → raw Markdown + extracted images
   - **Structuring**: raw Markdown → atomized chunks with YAML frontmatter (max 1000 tokens each)
   - **Verification** (Gemini 3 Pro): cross-references each atom against source PDF for numerical accuracy
   - **Linking**: inserts `[[wiki-links]]` between atoms sharing Part IDs or categories
6. Python service returns `{ task_id, markdown_files[], images[] }`
7. **Step 2 — write-to-wiki**: persists `.md` files and images to the wiki volume at `WIKI_PATH`
8. **Step 3 — index-in-qdrant**: generates dense (BAAI/bge-small-en-v1.5) + sparse (BM25) embeddings, upserts to Qdrant
9. Response with `{ indexedCount }` returned to the frontend

## Key Files

| File | Role |
|---|---|
| `apps/web/src/app/api/ingest/route.ts` | Next.js API route — receives PDF upload, triggers workflow |
| `apps/web/src/mastra/workflows/ingestion.ts` | 3-step Mastra workflow: extract → write → index |
| `apps/web/src/mastra/lib/qdrant-client.ts` | `indexFiles()` — generates embeddings and upserts vectors |
| `apps/web/src/mastra/lib/embeddings.ts` | Dense and sparse embedding generation via FastEmbed |
| `apps/web/src/mastra/lib/wiki-fs.ts` | `writeFiles()`, `writeImages()` — persist to wiki volume |
| `services/ingestion/src/routes/process.py` | FastAPI endpoint — orchestrates Python pipeline |
| `services/ingestion/src/pipeline/extractor.py` | MinerU PDF extraction wrapper |
| `services/ingestion/src/pipeline/structurer.py` | Atomization + YAML frontmatter generation |
| `services/ingestion/src/pipeline/verifier.py` | Gemini 3 Pro verification against source PDF |
| `services/ingestion/src/pipeline/linker.py` | Wiki-link generation based on Part IDs and categories |

## Data Shape

**Ingest API route input** (`POST /api/ingest`):
```
Content-Type: multipart/form-data
Body: file (PDF binary)
```

**Mastra workflow input schema:**
```typescript
z.object({
  fileName: z.string(),
  fileBuffer: z.string(),   // base64-encoded PDF
  sourceUrl: z.string().optional(),
})
```

**Python /process request:**
```json
{
  "file_name": "LIF-MD6000-datasheet.pdf",
  "file_data": "<base64-encoded PDF>",
  "source_url": "https://lattice.com/docs/LIF-MD6000-datasheet.pdf"
}
```

**Python /process response:**
```json
{
  "task_id": "lif-md6000-datasheet",
  "markdown_files": [
    {
      "path": "lif-md6000-datasheet/pinout-overview.md",
      "content": "---\nid: a1b2c3...\n---\n\n# Pinout Overview\n...",
      "frontmatter": { "id": "a1b2c3", "title": "Pinout Overview", "category": "pinout", ... }
    }
  ],
  "images": [
    { "path": "figure-1.png", "data": "<base64-encoded image>" }
  ]
}
```

**Workflow output schema:**
```typescript
z.object({ indexedCount: z.number() })
```

## Pipeline Stages (Python)

### 1. Extraction (`extractor.py`)

- Uses MinerU `Dripper` to parse PDF into raw Markdown
- Extracts embedded images to a separate directory
- Device controlled by `MINERU_DEVICE` env var (`cpu` or `cuda`)

### 2. Structuring (`structurer.py`)

- Splits raw Markdown at `##` headings
- Further splits sections exceeding 1000 tokens at paragraph boundaries
- Generates YAML frontmatter for each atom:
  - `id`: SHA-256 hash of `{filename}::{section_title}` (first 12 chars)
  - `title`: section heading text
  - `source`: original PDF filename
  - `part_ids`: extracted via regex (LIF-*, LCMXO*, ICE*, LFMEC*)
  - `category`: auto-detected from content (`pinout`, `protocol`, `rtl`, `dsl`, `general`)
  - `verified`: `false` (set to `true` after verification)
  - `created_at`: UTC ISO timestamp
- Uses `tiktoken` (`cl100k_base` encoding) for token counting

### 3. Verification (`verifier.py`)

- Sends each atom + source PDF to Gemini 3 Pro for cross-reference
- Checks: numerical values, RTL/HDL syntax, table accuracy
- Returns corrected Markdown if errors found, original if correct
- Sets `verified: true` in frontmatter on success
- PDF is sent as base64-encoded inline data alongside the generated Markdown

### 4. Linking (`linker.py`)

- Builds indices of Part IDs → file paths and categories → file paths
- For each atom, finds related atoms sharing Part IDs or categories
- Appends a `## Related Documents` section with `[[wiki-link|Display Text]]` entries

## Constraints & Edge Cases

- MinerU extraction can fail on scanned-only PDFs without OCR text layers — container includes tesseract-ocr as fallback
- Structuring may produce 1-2 very small atoms for documents with few headings
- Verification sends the entire PDF to Gemini 3 Pro for each atom — large PDFs with many atoms will incur significant API cost
- The ingestion service has memory limits (8G max, 4G reserved) to accommodate MinerU's memory usage
- No retry logic on verification failures — a single API error will leave the atom with `verified: false`
- Wiki volume is shared read-write between web-ui and ingestion-srv containers

## Related Docs

- [ARCHITECTURE.md](./ARCHITECTURE.md) — system overview
- [WIKI_FORMAT.md](./WIKI_FORMAT.md) — frontmatter schema and wiki-link syntax
- [CHAT_AND_RAG.md](./CHAT_AND_RAG.md) — how indexed content is queried

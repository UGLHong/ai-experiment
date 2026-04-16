---
description: Verify implementations locally using docker compose and browser
globs:
alwaysApply: true
---

# Local Verification Rules

## Mandatory Testing

**Every change or implementation MUST be manually tested before considering the task complete.** Choose the appropriate verification method:

| Change type | Verification method |
|---|---|
| Frontend UI (pages, components, styling) | Run dev server → open browser → visually inspect |
| API endpoints (new or modified) | Run dev server → call endpoint via `curl` |
| Agent/tools/guardrails changes | Test via chat interface or direct API call |
| Ingestion pipeline changes | Upload a test PDF and verify wiki output |
| Docker/infra changes | Run `docker compose up --build` and confirm healthy |

## Verification Process

### 1. Start Development Services

**Option A: Docker Compose (full stack)**
```bash
docker compose up --build
```
Wait for all services to report healthy before proceeding.

**Option B: Local dev (frontend only)**
```bash
cd apps/web && npm run dev
```
Wait for "Ready" in the terminal. Requires Qdrant and ingestion service to be available separately.

**Option C: Local dev (ingestion only)**
```bash
cd services/ingestion && uvicorn src.main:app --reload --port 8000
```

### 2. Service Health Checks

| Service | URL | Expected |
|---|---|---|
| web-ui | http://localhost:3000 | Next.js home page |
| ingestion-srv | http://localhost:8000/health | `{ "status": "ok" }` |
| vector-db | http://localhost:6333/healthz | 200 OK |

### 3. UI Changes — Open Browser and Verify

Use the browser MCP tools to:

1. Navigate to the affected page(s)
2. Take screenshots to visually inspect
3. Check that the UI renders correctly

Key pages to test:

| Page | URL | Purpose |
|---|---|---|
| Home | http://localhost:3000 | Navigation cards |
| Chat | http://localhost:3000/chat | Chat + wiki inspector split view |
| Wiki | http://localhost:3000/wiki/* | Standalone wiki browser |

### 4. API Changes — Call the Endpoint

```bash
# chat endpoint
curl -X POST http://localhost:3000/api/chat \
  -H "Content-Type: application/json" \
  -d '{"messages": [{"role": "user", "content": "What is the SPI protocol?"}]}'

# ingest endpoint
curl -X POST http://localhost:3000/api/ingest \
  -F "file=@test.pdf"

# wiki file reader
curl http://localhost:3000/api/wiki/some-file.md
```

### 5. Monitor Logs for Errors

**Browser Console:**
- Check for JavaScript errors, failed network requests, React warnings

**Docker Logs:**
```bash
docker compose logs -f web-ui
docker compose logs -f ingestion-srv
```

### 6. Test All Affected Routes

If changes touch shared components or utilities, verify all pages that use them.

## Error Handling

When errors are found:

1. Identify the root cause from console/backend logs
2. Fix the issue immediately
3. Re-verify after the fix
4. Repeat until no errors remain

**Give up after 3 failed attempts.** If verification still fails after 3 tries, stop retrying, assume the implementation is correct based on code review, and move on. Report what was attempted and what failed.

## User Intervention

Pause and ask the user to intervene when:

- **Login/auth required**: External service credentials needed
- **Manual data entry**: Testing requires specific PDF files only the user can provide
- **External services**: Third-party integrations need manual authorization
- **Destructive actions**: Operations that could affect production data
- **Ambiguous behavior**: Unclear whether observed behavior is correct

## Verification Checklist

Before marking implementation complete:

- [ ] Dev server or docker compose running without build errors
- [ ] Page loads without white screen or crashes
- [ ] No JavaScript errors in browser console
- [ ] No backend errors in server logs
- [ ] All interactive elements function correctly
- [ ] Visual appearance matches expectations
- [ ] All affected routes tested

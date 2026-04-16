# Frontend

## Overview

The frontend is a Next.js 16 (App Router) application that provides three main interfaces: an AI chat panel for querying hardware documentation, a Knowledge Inspector for browsing and auditing wiki content, and a PDF upload portal for ingesting new documents. The Mastra agent engine is embedded directly in the Next.js app.

## Pages

| Route | File | Purpose |
|---|---|---|
| `/` | `apps/web/src/app/page.tsx` | Home page with navigation cards (Chat, Knowledge Inspector, Ingest PDF) |
| `/chat` | `apps/web/src/app/chat/page.tsx` | Split-pane view: chat panel (left) + wiki viewer (right) |
| `/wiki/[...slug]` | `apps/web/src/app/wiki/[...slug]/page.tsx` | Standalone wiki document browser |

## API Routes

| Endpoint | File | Method | Purpose |
|---|---|---|---|
| `/api/chat` | `apps/web/src/app/api/chat/route.ts` | POST | SSE streaming chat via Mastra gkbAgent |
| `/api/ingest` | `apps/web/src/app/api/ingest/route.ts` | POST | PDF upload → triggers ingestion workflow |
| `/api/flag-error` | `apps/web/src/app/api/flag-error/route.ts` | POST | Triggers re-verification workflow for a wiki file |
| `/api/wiki/[...path]` | `apps/web/src/app/api/wiki/[...path]/route.ts` | GET | Reads and returns wiki Markdown file content |

## Key Files

| File | Role |
|---|---|
| `apps/web/src/app/layout.tsx` | Root layout — dark mode, Tailwind, metadata |
| `apps/web/src/app/globals.css` | Tailwind CSS import |
| `apps/web/src/app/page.tsx` | Home page with nav cards |
| `apps/web/src/app/chat/page.tsx` | Chat + Inspector split view |
| `apps/web/src/components/chat/chat-panel.tsx` | Chat container — uses `useChat` hook, handles send/stop |
| `apps/web/src/components/chat/chat-input.tsx` | Textarea + send/stop buttons |
| `apps/web/src/components/chat/message-list.tsx` | Renders list of message bubbles |
| `apps/web/src/components/chat/message-bubble.tsx` | Individual message — Markdown rendering for assistant, plain text for user |
| `apps/web/src/components/wiki/wiki-viewer.tsx` | Wiki content viewer with sidebar |
| `apps/web/src/components/wiki/wiki-sidebar.tsx` | File tree navigation for wiki documents |
| `apps/web/src/components/wiki/markdown-renderer.tsx` | Shared Markdown rendering component |
| `apps/web/src/components/wiki/flag-error-button.tsx` | "Flag Error" button — triggers re-verification |
| `apps/web/src/components/upload/upload-dropzone.tsx` | Drag-and-drop PDF upload with progress states |
| `apps/web/src/components/upload/ingestion-progress.tsx` | Ingestion progress indicator |
| `apps/web/src/ui/button.tsx` | Reusable button component |
| `apps/web/src/ui/input.tsx` | Reusable input component |
| `apps/web/src/ui/spinner.tsx` | Loading spinner |
| `apps/web/src/ui/split-pane.tsx` | Split pane layout |
| `apps/web/src/hooks/use-wiki-files.ts` | Hook for fetching and caching wiki file list |
| `apps/web/src/lib/api-client.ts` | API client utilities |
| `apps/web/src/lib/markdown-utils.ts` | Markdown utility functions |

## Component Architecture

```
layout.tsx
├── page.tsx (home — nav cards)
├── chat/page.tsx
│   ├── ChatPanel
│   │   ├── MessageList
│   │   │   └── MessageBubble (ReactMarkdown + remark-gfm + rehype-highlight)
│   │   └── ChatInput (textarea + Send/Stop buttons)
│   └── WikiViewer
│       ├── WikiSidebar (file tree)
│       ├── MarkdownRenderer
│       └── FlagErrorButton
└── wiki/[...slug]/page.tsx
    └── WikiViewer (same component, standalone mode)
```

## Chat Integration

The chat uses the Vercel AI SDK `useChat` hook via `@mastra/ai-sdk/react`:

```
ChatPanel
  → useChat({ transport: DefaultChatTransport({ api: '/api/chat' }) })
  → POST /api/chat
  → handleChatStream({ mastra, agentId: 'gkbAgent' })
  → createUIMessageStreamResponse({ stream })
  → SSE tokens → MessageList → MessageBubble
```

Key behaviors:
- Streaming display with "Streaming..." indicator
- Stop button to cancel in-progress generation
- Scroll-to-bottom on new messages
- Error display in red banner
- Markdown rendering with GFM tables and syntax-highlighted code blocks

## Upload Integration

```
UploadDropzone
  → handleUpload(file)
  → POST /api/ingest (multipart/form-data)
  → mastra.getWorkflow('ingestionWorkflow').createRun().start()
  → State transitions: idle → uploading → processing → done/error
```

Upload states: `idle`, `uploading`, `processing`, `done`, `error`

## Wiki Inspector

The wiki viewer provides:
- **Sidebar**: file tree of all wiki Markdown files, grouped by source document
- **Content area**: rendered Markdown with frontmatter display
- **Flag Error button**: triggers re-verification workflow for the current document
- **Wiki-link navigation**: clickable `[[wiki-links]]` resolve to other wiki pages

## Dependencies

| Package | Version | Purpose |
|---|---|---|
| `next` | ^16.0.0 | Framework |
| `react` / `react-dom` | ^19.2.0 | UI library |
| `@mastra/core` | ^1.16.0 | Agent engine |
| `@mastra/ai-sdk` | latest | Mastra ↔ AI SDK bridge |
| `ai` | ^6.0.159 | Vercel AI SDK |
| `@ai-sdk/google` | latest | Gemini model provider |
| `@ai-sdk/react` | ^3.0.161 | React hooks for AI SDK |
| `@qdrant/js-client-rest` | ^1.13.0 | Qdrant client |
| `fastembed` | ^1.0.0 | Dense + sparse embedding |
| `react-markdown` | ^9.0.0 | Markdown rendering |
| `remark-gfm` | ^4.0.0 | GitHub Flavored Markdown |
| `rehype-highlight` | ^7.0.0 | Syntax highlighting |
| `gray-matter` | ^4.0.3 | YAML frontmatter parsing |
| `tailwind-merge` | ^3.0.0 | Class name merging |
| `lucide-react` | latest | Icons |
| `zod` | ^3.24.0 | Schema validation |

## Styling

- Tailwind CSS 4 with PostCSS plugin (`@tailwindcss/postcss`)
- Dark mode support via system preference
- `twMerge` for dynamic class composition
- Responsive: split pane on desktop, stackable on mobile

## Constraints & Edge Cases

- Chat requires Qdrant to be running — search tool calls fail silently if unavailable
- Upload accepts only PDF files (`application/pdf`)
- Wiki sidebar requires the wiki API endpoint to list files — empty wiki shows empty sidebar
- SSE streaming may display partial Markdown during rendering
- Flag error button has a 3-second cooldown after successful flag

## Related Docs

- [ARCHITECTURE.md](./ARCHITECTURE.md) — system overview
- [CHAT_AND_RAG.md](./CHAT_AND_RAG.md) — agent, tools, guardrails
- [INGESTION_PIPELINE.md](./INGESTION_PIPELINE.md) — PDF upload flow

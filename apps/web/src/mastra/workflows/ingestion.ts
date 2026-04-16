import { createWorkflow, createStep } from '@mastra/core/workflows'
import { z } from 'zod'

const markdownFileSchema = z.object({
  path: z.string(),
  content: z.string(),
  frontmatter: z.record(z.unknown()),
})

const imageFileSchema = z.object({
  path: z.string(),
  data: z.string(),
})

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
    markdownFiles: z.array(markdownFileSchema),
    images: z.array(imageFileSchema),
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

    if (!response.ok) {
      throw new Error(`Ingestion service error: ${response.statusText}`)
    }

    return response.json()
  },
})

const writeToWiki = createStep({
  id: 'write-to-wiki',
  description: 'Persist Markdown files and images to the Git-versioned wiki volume',
  inputSchema: z.object({
    markdownFiles: z.array(markdownFileSchema),
    images: z.array(imageFileSchema),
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

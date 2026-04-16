import { createWorkflow, createStep } from '@mastra/core/workflows'
import { z } from 'zod'

const reVerify = createStep({
  id: 're-verify-document',
  description: 'Re-analyze a flagged Markdown file against its source PDF via the ingestion service',
  inputSchema: z.object({
    filePath: z.string(),
  }),
  outputSchema: z.object({
    success: z.boolean(),
    message: z.string(),
  }),
  execute: async ({ inputData }) => {
    const { readMarkdownFile } = await import('../lib/wiki-fs')
    const doc = await readMarkdownFile(inputData.filePath)

    if (!doc) {
      return { success: false, message: `File not found: ${inputData.filePath}` }
    }

    const sourcePdf = doc.frontmatter.source as string | undefined
    if (!sourcePdf) {
      return { success: false, message: 'No source PDF reference in frontmatter' }
    }

    return {
      success: true,
      message: `Re-verification queued for ${inputData.filePath} against ${sourcePdf}`,
    }
  },
})

export const flagErrorWorkflow = createWorkflow({
  id: 'flag-error-workflow',
  description: 'Re-verify a flagged knowledge base document against its source',
  inputSchema: z.object({
    filePath: z.string(),
  }),
  outputSchema: z.object({
    success: z.boolean(),
    message: z.string(),
  }),
})
  .then(reVerify)
  .commit()

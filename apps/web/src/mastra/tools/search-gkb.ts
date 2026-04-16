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
  execute: async (inputData) => {
    const results = await hybridSearch({
      query: inputData.query,
      partId: inputData.partId,
      category: inputData.category,
      limit: inputData.limit ?? 8,
    })
    return { results }
  },
})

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
  execute: async (inputData) => {
    const source = await readMarkdownFile(inputData.filePath)
    if (!source) {
      return { sourceContent: '', relatedFiles: [] }
    }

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
          title: (related.frontmatter.title as string) ?? linkPath,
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

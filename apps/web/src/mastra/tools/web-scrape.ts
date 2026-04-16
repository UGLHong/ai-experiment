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
  execute: async (inputData) => {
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

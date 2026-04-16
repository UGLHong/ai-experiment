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

  inputProcessors: [inputProcessor],
  outputProcessors: [outputProcessor],
})

import { Mastra } from '@mastra/core'
import { gkbAgent } from './agents/gkb-agent'
import { ingestionWorkflow } from './workflows/ingestion'
import { flagErrorWorkflow } from './workflows/flag-error'
import { ensureCollection } from './lib/qdrant-client'

try {
  await ensureCollection()
} catch (error) {
  console.warn('Qdrant collection setup failed — will retry on first use:', error)
}

export const mastra = new Mastra({
  agents: { gkbAgent },
  workflows: { ingestionWorkflow, flagErrorWorkflow },
})

import { handleChatStream } from '@mastra/ai-sdk'
import { createUIMessageStreamResponse } from 'ai'
import { mastra } from '@/mastra'

export const runtime = 'nodejs'

export async function POST(request: Request) {
  const params = await request.json()
  const stream = await handleChatStream({
    mastra,
    agentId: 'gkbAgent',
    params,
    version: 'v6',
  })
  return createUIMessageStreamResponse({ stream })
}

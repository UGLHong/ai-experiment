import { NextResponse } from 'next/server'
import { mastra } from '@/mastra'

export async function POST(request: Request) {
  const { filePath } = await request.json()

  if (!filePath) {
    return NextResponse.json({ error: 'No filePath provided' }, { status: 400 })
  }

  const workflow = mastra.getWorkflow('flagErrorWorkflow')
  const run = await workflow.createRun()
  const result = await run.start({ inputData: { filePath } })

  return NextResponse.json(result)
}

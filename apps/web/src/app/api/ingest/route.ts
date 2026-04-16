import { NextResponse } from 'next/server'
import { mastra } from '@/mastra'

export async function POST(request: Request) {
  const formData = await request.formData()
  const file = formData.get('file') as File

  if (!file) {
    return NextResponse.json({ error: 'No file provided' }, { status: 400 })
  }

  const buffer = await file.arrayBuffer()
  const base64Data = Buffer.from(buffer).toString('base64')

  const workflow = mastra.getWorkflow('ingestionWorkflow')
  const run = await workflow.createRun()
  const result = await run.start({
    inputData: {
      fileName: file.name,
      fileBuffer: base64Data,
    },
  })

  return NextResponse.json(result)
}

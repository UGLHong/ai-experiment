import { NextResponse } from 'next/server'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { glob } from 'glob'

const WIKI_PATH = process.env.WIKI_PATH ?? '/data/wiki'

async function buildFileTree(): Promise<Record<string, string[]>> {
  const files = await glob('**/*.md', { cwd: WIKI_PATH })
  const tree: Record<string, string[]> = {}

  for (const file of files.sort()) {
    const parts = file.split('/')
    if (parts.length < 2) continue
    const folder = parts.slice(0, -1).join('/')
    const fileName = parts[parts.length - 1]
    if (!tree[folder]) tree[folder] = []
    tree[folder].push(fileName)
  }

  return tree
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ path: string[] }> },
) {
  const { path } = await params
  const filePath = path.join('/')

  if (filePath === 'index.json') {
    try {
      const tree = await buildFileTree()
      return NextResponse.json({ tree })
    } catch {
      return NextResponse.json({ tree: {} })
    }
  }

  const fullPath = join(WIKI_PATH, filePath)

  try {
    const content = await readFile(fullPath, 'utf-8')
    return NextResponse.json({ content, path: filePath })
  } catch {
    return NextResponse.json({ error: 'File not found' }, { status: 404 })
  }
}

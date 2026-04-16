import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { join, dirname } from 'node:path'
import { glob } from 'glob'
import matter from 'gray-matter'

const WIKI_ROOT = process.env.WIKI_PATH ?? '/data/wiki'

interface MarkdownDocument {
  content: string
  frontmatter: Record<string, unknown>
}

export async function readMarkdownFile(
  relativePath: string,
): Promise<MarkdownDocument | null> {
  const fullPath = join(WIKI_ROOT, relativePath)
  try {
    const raw = await readFile(fullPath, 'utf-8')
    const { data, content } = matter(raw)
    return { content, frontmatter: data }
  } catch {
    return null
  }
}

export function resolveWikiLinks(content: string): string[] {
  const linkPattern = /\[\[([^\]]+)\]\]/g
  const links: string[] = []
  let match: RegExpExecArray | null

  while ((match = linkPattern.exec(content)) !== null) {
    const linkTarget = match[1].split('|')[0].trim()
    const resolvedPath = linkTarget.endsWith('.md')
      ? linkTarget
      : `${linkTarget}.md`
    links.push(resolvedPath)
  }

  return links
}

export async function writeFiles(
  files: Array<{ path: string; content: string }>,
): Promise<string[]> {
  const written: string[] = []

  for (const file of files) {
    const fullPath = join(WIKI_ROOT, file.path)
    await mkdir(dirname(fullPath), { recursive: true })
    await writeFile(fullPath, file.content, 'utf-8')
    written.push(file.path)
  }

  return written
}

export async function writeImages(
  images: Array<{ path: string; data: string }>,
) {
  for (const image of images) {
    const fullPath = join(WIKI_ROOT, 'images', image.path)
    await mkdir(dirname(fullPath), { recursive: true })
    await writeFile(fullPath, Buffer.from(image.data, 'base64'))
  }
}

export async function listAllMarkdownFiles(): Promise<string[]> {
  return glob('**/*.md', { cwd: WIKI_ROOT })
}

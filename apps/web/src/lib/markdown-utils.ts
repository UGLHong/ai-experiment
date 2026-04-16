export function extractFrontmatter(markdown: string): {
  frontmatter: Record<string, unknown>
  content: string
} {
  const fmMatch = markdown.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/)
  if (!fmMatch) {
    return { frontmatter: {}, content: markdown }
  }

  try {
    const pairs = fmMatch[1].split('\n').reduce(
      (acc, line) => {
        const colonIndex = line.indexOf(':')
        if (colonIndex > 0) {
          const key = line.slice(0, colonIndex).trim()
          const value = line.slice(colonIndex + 1).trim()
          acc[key] = value
        }
        return acc
      },
      {} as Record<string, unknown>,
    )

    return { frontmatter: pairs, content: fmMatch[2] }
  } catch {
    return { frontmatter: {}, content: markdown }
  }
}

export function resolveWikiLinksToHtml(content: string): string {
  return content.replace(
    /\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g,
    (_match, target: string, display?: string) => {
      const label = display ?? target
      const href = `/wiki/${target}`
      return `[${label}](${href})`
    },
  )
}

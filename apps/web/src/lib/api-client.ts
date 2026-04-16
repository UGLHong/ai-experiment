const MASTRA_URL = process.env.NEXT_PUBLIC_MASTRA_URL ?? 'http://localhost:4111'

export async function fetchFromMastra(path: string, options?: RequestInit) {
  const response = await fetch(`${MASTRA_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options?.headers,
    },
  })

  if (!response.ok) {
    throw new Error(`Mastra API error: ${response.statusText}`)
  }

  return response.json()
}

import { GoogleGenAI } from '@google/genai'

const genai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY })

interface CacheEntry {
  name: string
  expiresAt: number
}

const activeCaches = new Map<string, CacheEntry>()

export async function getOrCreateCache(
  cacheKey: string,
  contents: string,
  ttlSeconds: number = 14400,
): Promise<string> {
  const existing = activeCaches.get(cacheKey)
  if (existing && existing.expiresAt > Date.now()) {
    return existing.name
  }

  const cache = await genai.caches.create({
    model: 'gemini-2.0-flash',
    config: {
      displayName: `gkb-${cacheKey}`,
      contents: [{ role: 'user', parts: [{ text: contents }] }],
      ttl: `${ttlSeconds}s`,
    },
  })

  activeCaches.set(cacheKey, {
    name: cache.name!,
    expiresAt: Date.now() + ttlSeconds * 1000,
  })

  return cache.name!
}

export async function queryWithCache(
  cacheName: string,
  userQuery: string,
): Promise<string> {
  const response = await genai.models.generateContent({
    model: 'gemini-2.0-flash',
    contents: [{ role: 'user', parts: [{ text: userQuery }] }],
    config: { cachedContent: cacheName },
  })

  return response.text ?? ''
}

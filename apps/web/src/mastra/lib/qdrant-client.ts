import { QdrantClient } from '@qdrant/js-client-rest'
import { generateDenseEmbedding, generateSparseEmbedding } from './embeddings'
import { readMarkdownFile } from './wiki-fs'

const COLLECTION_NAME = 'gkb_documents'

const client = new QdrantClient({
  url: process.env.QDRANT_URL ?? 'http://localhost:6333',
})

interface SearchParams {
  query: string
  partId?: string
  category?: string
  limit: number
}

export async function ensureCollection() {
  const collections = await client.getCollections()
  const exists = collections.collections.some(
    (collection) => collection.name === COLLECTION_NAME,
  )

  if (!exists) {
    await client.createCollection(COLLECTION_NAME, {
      vectors: {
        dense: { size: 384, distance: 'Cosine' },
      },
      sparse_vectors: {
        sparse: { modifier: 'idf' },
      },
    })

    await client.createPayloadIndex(COLLECTION_NAME, {
      field_name: 'part_id',
      field_schema: 'keyword',
    })
    await client.createPayloadIndex(COLLECTION_NAME, {
      field_name: 'category',
      field_schema: 'keyword',
    })
  }
}

export async function hybridSearch(params: SearchParams) {
  const denseVector = await generateDenseEmbedding(params.query)
  const sparseVector = await generateSparseEmbedding(params.query)

  const mustConditions: Record<string, unknown>[] = []

  if (params.partId) {
    mustConditions.push({ key: 'part_id', match: { value: params.partId } })
  }
  if (params.category) {
    mustConditions.push({ key: 'category', match: { value: params.category } })
  }

  const filter = mustConditions.length > 0 ? { must: mustConditions } : undefined

  const results = await client.query(COLLECTION_NAME, {
    prefetch: [
      {
        query: denseVector,
        using: 'dense',
        limit: params.limit * 2,
        ...(filter ? { filter } : {}),
      },
      {
        query: { indices: sparseVector.indices, values: sparseVector.values },
        using: 'sparse',
        limit: params.limit * 2,
        ...(filter ? { filter } : {}),
      },
    ],
    query: { fusion: 'rrf' },
    limit: params.limit,
    with_payload: true,
  })

  return results.points.map((point) => ({
    filePath: point.payload?.file_path as string,
    title: point.payload?.title as string,
    content: point.payload?.content as string,
    score: point.score,
    frontmatter: (point.payload?.frontmatter as Record<string, unknown>) ?? {},
  }))
}

export async function indexFiles(filePaths: string[]): Promise<number> {
  const points = []

  for (const filePath of filePaths) {
    const doc = await readMarkdownFile(filePath)
    if (!doc) continue

    const dense = await generateDenseEmbedding(doc.content)
    const sparse = await generateSparseEmbedding(doc.content)

    points.push({
      id: Buffer.from(filePath).toString('base64url'),
      vector: {
        dense,
        sparse: { indices: sparse.indices, values: sparse.values },
      },
      payload: {
        file_path: filePath,
        title: doc.frontmatter.title ?? filePath,
        content: doc.content.slice(0, 2000),
        part_id: doc.frontmatter.part_id ?? null,
        category: doc.frontmatter.category ?? 'general',
        frontmatter: doc.frontmatter,
      },
    })
  }

  if (points.length > 0) {
    await client.upsert(COLLECTION_NAME, { points })
  }

  return points.length
}

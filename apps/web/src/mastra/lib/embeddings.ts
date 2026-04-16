import { FlagEmbedding, EmbeddingModel } from 'fastembed'

interface SparseVector {
  indices: number[]
  values: number[]
}

const VOCAB_SIZE = 30_000

let denseModel: FlagEmbedding | null = null

async function getDenseModel(): Promise<FlagEmbedding> {
  if (!denseModel) {
    denseModel = await FlagEmbedding.init({ model: EmbeddingModel.BGESmallENV15 })
  }
  return denseModel
}

function hashWord(word: string): number {
  let hash = 5381
  for (let i = 0; i < word.length; i++) {
    hash = ((hash << 5) + hash) ^ word.charCodeAt(i)
  }
  return Math.abs(hash) % VOCAB_SIZE
}

function bm25Approximate(text: string): SparseVector {
  const words = text.toLowerCase().match(/\b\w+\b/g) ?? []
  const termFreq = new Map<number, number>()

  for (const word of words) {
    const hash = hashWord(word)
    termFreq.set(hash, (termFreq.get(hash) ?? 0) + 1)
  }

  const total = words.length || 1
  const indices = [...termFreq.keys()]
  const values = indices.map((idx) => (termFreq.get(idx) ?? 0) / total)

  return { indices, values }
}

export async function generateDenseEmbedding(text: string): Promise<number[]> {
  const model = await getDenseModel()
  return model.queryEmbed(text)
}

export async function generateSparseEmbedding(text: string): Promise<SparseVector> {
  return bm25Approximate(text)
}

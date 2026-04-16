import type { OutputProcessor, ProcessOutputResultArgs } from '@mastra/core/processors'

const UNVERIFIED_PATTERNS = [
  /\b\d+(\.\d+)?\s*(V|mV|kV|A|mA|μA|MHz|GHz|ns|ps|μs)\b/,
  /\bVCC\w*\s*=\s*\d/i,
  /\bI[OC][A-Z]*\s*=\s*\d/i,
]

const SOURCE_TOOLS = new Set(['search_gkb', 'fetch_related_docs'])

export const outputProcessor: OutputProcessor = {
  id: 'hardware-accuracy-guard',
  processOutputResult(args: ProcessOutputResultArgs) {
    const { result, messageList } = args

    const hasSourceCitation = result.steps.some((step) =>
      step.toolResults?.some((toolResult) => SOURCE_TOOLS.has(toolResult.payload.toolName)),
    )

    if (hasSourceCitation) return messageList

    const needsWarning = UNVERIFIED_PATTERNS.some((pattern) => pattern.test(result.text))
    if (!needsWarning) return messageList

    args.abort(
      'Response contains hardware values without verified source citations. ' +
        'Please use search_gkb or fetch_related_docs to verify values before responding.',
      { retry: true },
    )
  },
}

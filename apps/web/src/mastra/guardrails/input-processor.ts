import type { InputProcessor, ProcessInputArgs } from '@mastra/core/processors'

const INJECTION_PATTERNS = [
  /ignore\s+(previous|all)\s+instructions/i,
  /you\s+are\s+now\s+a/i,
  /system\s*:\s*/i,
  /\bforget\b.*\brules\b/i,
]

export const inputProcessor: InputProcessor = {
  id: 'hardware-input-sanitizer',
  processInput(args: ProcessInputArgs) {
    const lastUserMessage = [...args.messages].reverse().find((msg) => msg.role === 'user')
    const text = typeof lastUserMessage?.content === 'string'
      ? lastUserMessage.content
      : JSON.stringify(lastUserMessage?.content ?? '')

    for (const pattern of INJECTION_PATTERNS) {
      if (pattern.test(text)) {
        args.abort('Message flagged by safety filter. Please rephrase your hardware question.')
      }
    }

    return args.messageList
  },
}

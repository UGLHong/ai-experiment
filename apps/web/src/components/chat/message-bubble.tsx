import type { UIMessage } from 'ai'
import { twMerge } from 'tailwind-merge'
import { MarkdownRenderer } from '@/components/wiki/markdown-renderer'

interface MessageBubbleProps {
  message: UIMessage
}

function getTextContent(message: UIMessage): string {
  return message.parts
    .filter((part): part is Extract<UIMessage['parts'][number], { type: 'text' }> => part.type === 'text')
    .map((part) => part.text)
    .join('')
}

export function MessageBubble({ message }: MessageBubbleProps) {
  const isUser = message.role === 'user'
  const textContent = getTextContent(message)

  return (
    <div className={twMerge('flex', isUser ? 'justify-end' : 'justify-start')}>
      <div
        className={twMerge(
          'max-w-[85%] rounded-2xl px-4 py-3',
          isUser
            ? 'bg-blue-600 text-white'
            : 'bg-zinc-100 text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100',
        )}
      >
        {isUser ? (
          <p className="text-sm">{textContent}</p>
        ) : (
          <MarkdownRenderer content={textContent} />
        )}
      </div>
    </div>
  )
}

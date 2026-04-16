'use client'

import { useCallback, useRef } from 'react'
import { useChat } from '@ai-sdk/react'
import { DefaultChatTransport } from 'ai'
import { MessageList } from './message-list'
import { ChatInput } from './chat-input'

const transport = new DefaultChatTransport({ api: '/api/chat' })

export function ChatPanel() {
  const scrollRef = useRef<HTMLDivElement>(null)

  const { messages, sendMessage, status, stop, error } = useChat({ transport })

  const handleSend = useCallback(
    async (text: string) => {
      await sendMessage({ text })
      scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight })
    },
    [sendMessage],
  )

  const isStreaming = status === 'streaming' || status === 'submitted'

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2 border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
        <h2 className="text-sm font-semibold">Chat</h2>
        {isStreaming && (
          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-700 dark:bg-amber-900/30 dark:text-amber-400">
            Streaming...
          </span>
        )}
      </div>

      <div ref={scrollRef} className="flex-1 overflow-y-auto p-4">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-zinc-400">
            <p className="text-sm">Ask a question about Lattice hardware</p>
            <p className="text-xs">e.g. &quot;What are the SPI timing specs for LIF-MD6000?&quot;</p>
          </div>
        ) : (
          <MessageList messages={messages} />
        )}
        {error && (
          <div className="mt-2 rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-900/20 dark:text-red-400">
            {error.message}
          </div>
        )}
      </div>

      <ChatInput onSend={handleSend} disabled={isStreaming} onStop={stop} />
    </div>
  )
}

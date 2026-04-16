'use client'

import { useState } from 'react'
import { MessageSquare, BookOpen, Upload } from 'lucide-react'
import { twMerge } from 'tailwind-merge'
import { ChatPanel } from '@/components/chat/chat-panel'
import { WikiViewer } from '@/components/wiki/wiki-viewer'
import { UploadDropzone } from '@/components/upload/upload-dropzone'

type RightPanel = 'wiki' | 'upload'

export default function ChatPage() {
  const [rightPanel, setRightPanel] = useState<RightPanel>('wiki')

  return (
    <div className="flex h-screen flex-col">
      <header className="flex items-center justify-between border-b border-zinc-200 px-6 py-3 dark:border-zinc-800">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-5 w-5 text-blue-600" />
          <h1 className="text-lg font-bold">Lattice GenKB</h1>
        </div>
        <div className="flex gap-1 rounded-lg bg-zinc-100 p-1 dark:bg-zinc-900">
          <TabButton
            active={rightPanel === 'wiki'}
            onClick={() => setRightPanel('wiki')}
            icon={<BookOpen className="h-4 w-4" />}
            label="Inspector"
          />
          <TabButton
            active={rightPanel === 'upload'}
            onClick={() => setRightPanel('upload')}
            icon={<Upload className="h-4 w-4" />}
            label="Upload"
          />
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        <div className="w-1/2 border-r border-zinc-200 dark:border-zinc-800">
          <ChatPanel />
        </div>
        <div className="w-1/2">
          {rightPanel === 'wiki' ? (
            <WikiViewer />
          ) : (
            <div className="flex h-full items-center justify-center p-8">
              <UploadDropzone />
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function TabButton({
  active,
  onClick,
  icon,
  label,
}: {
  active: boolean
  onClick: () => void
  icon: React.ReactNode
  label: string
}) {
  return (
    <button
      onClick={onClick}
      className={twMerge(
        'flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition',
        active
          ? 'bg-white text-zinc-900 shadow-sm dark:bg-zinc-800 dark:text-zinc-100'
          : 'text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300',
      )}
    >
      {icon}
      {label}
    </button>
  )
}

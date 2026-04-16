'use client'

import { useCallback, useMemo, useState } from 'react'
import { WikiSidebar } from './wiki-sidebar'
import { FlagErrorButton } from './flag-error-button'
import { MarkdownRenderer } from './markdown-renderer'

export function WikiViewer() {
  const [selectedFile, setSelectedFile] = useState<string | null>(null)
  const [fileContent, setFileContent] = useState<string>('')

  const handleFileSelect = useCallback(async (filePath: string) => {
    setSelectedFile(filePath)
    const response = await fetch(`/api/wiki/${filePath}`)
    const data = await response.json()
    setFileContent(data.content ?? '')
  }, [])

  const displayPath = useMemo(
    () => selectedFile?.replace(/\.md$/, '') ?? null,
    [selectedFile],
  )

  return (
    <div className="flex h-full">
      <WikiSidebar onFileSelect={handleFileSelect} selectedFile={selectedFile} />

      <div className="flex-1 overflow-y-auto">
        {selectedFile ? (
          <div className="p-6">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold">{displayPath}</h2>
                <p className="text-xs text-zinc-500">{selectedFile}</p>
              </div>
              <FlagErrorButton filePath={selectedFile} />
            </div>
            <MarkdownRenderer content={fileContent} />
          </div>
        ) : (
          <div className="flex h-full items-center justify-center text-zinc-400">
            <p className="text-sm">Select a file from the sidebar to inspect</p>
          </div>
        )}
      </div>
    </div>
  )
}

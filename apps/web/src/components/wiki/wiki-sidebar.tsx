'use client'

import { useCallback, useEffect, useState } from 'react'
import { FileText, FolderOpen, RefreshCw } from 'lucide-react'
import { twMerge } from 'tailwind-merge'

interface WikiSidebarProps {
  onFileSelect: (filePath: string) => void
  selectedFile: string | null
}

interface FileTree {
  [folder: string]: string[]
}

export function WikiSidebar({ onFileSelect, selectedFile }: WikiSidebarProps) {
  const [fileTree, setFileTree] = useState<FileTree>({})
  const [loading, setLoading] = useState(false)

  const loadFiles = useCallback(async () => {
    setLoading(true)
    try {
      const response = await fetch('/api/wiki/index.json')
      if (response.ok) {
        const data = await response.json()
        setFileTree(data.tree ?? {})
      }
    } catch {
      // wiki may be empty initially
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadFiles()
  }, [loadFiles])

  const folders = Object.keys(fileTree).sort()

  return (
    <div className="flex w-56 flex-col border-r border-zinc-200 dark:border-zinc-800">
      <div className="flex items-center justify-between border-b border-zinc-200 px-3 py-2 dark:border-zinc-800">
        <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
          Files
        </span>
        <button
          onClick={loadFiles}
          className="rounded p-1 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300"
        >
          <RefreshCw className={twMerge('h-3.5 w-3.5', loading && 'animate-spin')} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-2">
        {folders.length === 0 ? (
          <p className="px-2 py-4 text-center text-xs text-zinc-400">
            No files yet. Upload a PDF to get started.
          </p>
        ) : (
          folders.map((folder) => (
            <div key={folder} className="mb-2">
              <div className="flex items-center gap-1.5 px-2 py-1 text-xs font-medium text-zinc-500">
                <FolderOpen className="h-3.5 w-3.5" />
                {folder}
              </div>
              {fileTree[folder].map((fileName) => {
                const fullPath = `${folder}/${fileName}`
                return (
                  <button
                    key={fullPath}
                    onClick={() => onFileSelect(fullPath)}
                    className={twMerge(
                      'flex w-full items-center gap-1.5 rounded-md px-3 py-1 text-left text-xs transition',
                      selectedFile === fullPath
                        ? 'bg-blue-50 text-blue-700 dark:bg-blue-900/20 dark:text-blue-400'
                        : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800',
                    )}
                  >
                    <FileText className="h-3 w-3 shrink-0" />
                    <span className="truncate">{fileName}</span>
                  </button>
                )
              })}
            </div>
          ))
        )}
      </div>
    </div>
  )
}

'use client'

import { useCallback, useEffect, useState } from 'react'

interface FileTree {
  [folder: string]: string[]
}

export function useWikiFiles() {
  const [fileTree, setFileTree] = useState<FileTree>({})
  const [loading, setLoading] = useState(false)

  const refresh = useCallback(async () => {
    setLoading(true)
    try {
      const response = await fetch('/api/wiki/index.json')
      if (response.ok) {
        const data = await response.json()
        setFileTree(data.tree ?? {})
      }
    } catch {
      // wiki may be empty
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  return { fileTree, loading, refresh }
}

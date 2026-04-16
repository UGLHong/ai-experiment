'use client'

import { useCallback, useState } from 'react'
import { Upload, FileText, Loader2, CheckCircle } from 'lucide-react'

type UploadState = 'idle' | 'uploading' | 'processing' | 'done' | 'error'

export function UploadDropzone() {
  const [state, setState] = useState<UploadState>('idle')
  const [fileName, setFileName] = useState('')
  const [errorMessage, setErrorMessage] = useState('')

  const handleUpload = useCallback(async (file: File) => {
    setFileName(file.name)
    setState('uploading')
    setErrorMessage('')

    const formData = new FormData()
    formData.append('file', file)

    try {
      setState('processing')
      const response = await fetch('/api/ingest', {
        method: 'POST',
        body: formData,
      })

      if (!response.ok) {
        throw new Error(`Ingestion failed: ${response.statusText}`)
      }

      setState('done')
    } catch (err) {
      setState('error')
      setErrorMessage(err instanceof Error ? err.message : 'Upload failed')
    }
  }, [])

  const handleDrop = useCallback(
    (event: React.DragEvent) => {
      event.preventDefault()
      const file = event.dataTransfer.files[0]
      if (file?.type === 'application/pdf') {
        handleUpload(file)
      }
    },
    [handleUpload],
  )

  const handleFileInput = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0]
      if (file) handleUpload(file)
    },
    [handleUpload],
  )

  return (
    <div
      onDrop={handleDrop}
      onDragOver={(event) => event.preventDefault()}
      className="mx-auto max-w-md rounded-2xl border-2 border-dashed border-zinc-300 p-8 text-center transition hover:border-blue-400 dark:border-zinc-700"
    >
      {state === 'idle' && (
        <>
          <Upload className="mx-auto mb-3 h-10 w-10 text-zinc-400" />
          <p className="mb-2 text-sm font-medium">Drop a PDF here</p>
          <p className="mb-4 text-xs text-zinc-500">
            RTL specs, pinout sheets, DSL manuals
          </p>
          <label className="cursor-pointer rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700">
            Browse Files
            <input
              type="file"
              accept="application/pdf"
              onChange={handleFileInput}
              className="hidden"
            />
          </label>
        </>
      )}

      {state === 'uploading' && (
        <div className="flex flex-col items-center gap-2">
          <Loader2 className="h-8 w-8 animate-spin text-blue-500" />
          <p className="text-sm">Uploading {fileName}...</p>
        </div>
      )}

      {state === 'processing' && (
        <div className="flex flex-col items-center gap-2">
          <FileText className="h-8 w-8 text-amber-500" />
          <p className="text-sm font-medium">Processing with MinerU...</p>
          <p className="text-xs text-zinc-500">
            Extracting, structuring, verifying, and linking
          </p>
        </div>
      )}

      {state === 'done' && (
        <div className="flex flex-col items-center gap-2">
          <CheckCircle className="h-8 w-8 text-green-500" />
          <p className="text-sm font-medium text-green-700">
            {fileName} ingested successfully
          </p>
          <button
            onClick={() => setState('idle')}
            className="mt-2 text-xs text-blue-600 underline"
          >
            Upload another
          </button>
        </div>
      )}

      {state === 'error' && (
        <div className="flex flex-col items-center gap-2">
          <p className="text-sm font-medium text-red-600">{errorMessage}</p>
          <button
            onClick={() => setState('idle')}
            className="mt-2 text-xs text-blue-600 underline"
          >
            Try again
          </button>
        </div>
      )}
    </div>
  )
}

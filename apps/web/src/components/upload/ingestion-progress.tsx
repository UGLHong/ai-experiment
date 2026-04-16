import { CheckCircle, FileText, Loader2, XCircle } from 'lucide-react'
import { twMerge } from 'tailwind-merge'

type IngestionStatus = 'uploading' | 'processing' | 'done' | 'error'

interface IngestionProgressProps {
  status: IngestionStatus
  fileName: string
  errorMessage?: string
}

const statusConfig: Record<IngestionStatus, { icon: React.ElementType; label: string; color: string }> = {
  uploading: { icon: Loader2, label: 'Uploading...', color: 'text-blue-500' },
  processing: { icon: FileText, label: 'Processing with MinerU...', color: 'text-amber-500' },
  done: { icon: CheckCircle, label: 'Ingested successfully', color: 'text-green-500' },
  error: { icon: XCircle, label: 'Ingestion failed', color: 'text-red-500' },
}

export function IngestionProgress({ status, fileName, errorMessage }: IngestionProgressProps) {
  const { icon: Icon, label, color } = statusConfig[status]
  const isSpinning = status === 'uploading' || status === 'processing'

  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-zinc-200 p-6 dark:border-zinc-800">
      <Icon className={twMerge('h-10 w-10', color, isSpinning && 'animate-spin')} />
      <div className="text-center">
        <p className="text-sm font-medium">{label}</p>
        <p className="mt-0.5 text-xs text-zinc-500">{fileName}</p>
        {status === 'error' && errorMessage && (
          <p className="mt-1 text-xs text-red-600">{errorMessage}</p>
        )}
      </div>
      {status === 'processing' && (
        <p className="text-xs text-zinc-400">Extracting, structuring, verifying, and linking</p>
      )}
    </div>
  )
}

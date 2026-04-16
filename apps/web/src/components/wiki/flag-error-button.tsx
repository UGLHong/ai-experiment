'use client'

import { useCallback, useState } from 'react'
import { AlertTriangle, Check, Loader2 } from 'lucide-react'
import { twMerge } from 'tailwind-merge'

interface FlagErrorButtonProps {
  filePath: string
}

export function FlagErrorButton({ filePath }: FlagErrorButtonProps) {
  const [state, setState] = useState<'idle' | 'loading' | 'done'>('idle')

  const handleFlag = useCallback(async () => {
    setState('loading')
    try {
      await fetch('/api/flag-error', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filePath }),
      })
      setState('done')
      setTimeout(() => setState('idle'), 3000)
    } catch {
      setState('idle')
    }
  }, [filePath])

  return (
    <button
      onClick={handleFlag}
      disabled={state !== 'idle'}
      className={twMerge(
        'flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition',
        state === 'idle' &&
          'bg-amber-50 text-amber-700 hover:bg-amber-100 dark:bg-amber-900/20 dark:text-amber-400',
        state === 'loading' && 'bg-zinc-100 text-zinc-500',
        state === 'done' && 'bg-green-50 text-green-700',
      )}
    >
      {state === 'idle' && <AlertTriangle className="h-4 w-4" />}
      {state === 'loading' && <Loader2 className="h-4 w-4 animate-spin" />}
      {state === 'done' && <Check className="h-4 w-4" />}
      {state === 'idle' && 'Flag Error'}
      {state === 'loading' && 'Re-analyzing...'}
      {state === 'done' && 'Queued'}
    </button>
  )
}

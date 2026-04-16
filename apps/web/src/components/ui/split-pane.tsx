'use client'

import { useCallback, useRef, useState } from 'react'
import { twMerge } from 'tailwind-merge'

interface SplitPaneProps {
  left: React.ReactNode
  right: React.ReactNode
  defaultSplit?: number
  className?: string
}

export function SplitPane({ left, right, defaultSplit = 50, className }: SplitPaneProps) {
  const [split, setSplit] = useState(defaultSplit)
  const containerRef = useRef<HTMLDivElement>(null)
  const dragging = useRef(false)

  const handleMouseDown = useCallback(() => {
    dragging.current = true
  }, [])

  const handleMouseMove = useCallback((event: React.MouseEvent) => {
    if (!dragging.current || !containerRef.current) return
    const rect = containerRef.current.getBoundingClientRect()
    const newSplit = ((event.clientX - rect.left) / rect.width) * 100
    setSplit(Math.max(20, Math.min(80, newSplit)))
  }, [])

  const handleMouseUp = useCallback(() => {
    dragging.current = false
  }, [])

  return (
    <div
      ref={containerRef}
      className={twMerge('flex h-full overflow-hidden', className)}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
    >
      <div style={{ width: `${split}%` }} className="overflow-hidden">
        {left}
      </div>

      <div
        className="w-1 cursor-col-resize bg-zinc-200 hover:bg-blue-400 dark:bg-zinc-800 dark:hover:bg-blue-600"
        onMouseDown={handleMouseDown}
      />

      <div style={{ width: `${100 - split}%` }} className="overflow-hidden">
        {right}
      </div>
    </div>
  )
}

"use client"

import * as React from "react"
import type { ExportRange } from "@/lib/credit/exportSettings"
import { useMessages } from "@/lib/i18n"

interface TimelineBarProps {
  progressRef: React.MutableRefObject<number>
  // null = playing/idle (follow progressRef); number = a seek is active (frozen at that value)
  seekValue: number | null
  onSeekStart: () => void
  onSeek: (v: number) => void
  // Optional item-boundary marks (fractions 0-1) drawn over the track.
  ticks?: number[]
  // Marked in/out range (fractions 0-1), drawn as a band over the track.
  range?: ExportRange | null
}

// Progress bar under the stage. When no seek is active it follows progressRef via
// its own RAF (no parent re-render). When a seek is active (scrubbing OR frozen
// after release) it shows the controlled seek value — so the thumb never jumps back.
export function TimelineBar({ progressRef, seekValue, onSeekStart, onSeek, ticks, range }: TimelineBarProps) {
  const m = useMessages()
  const seekActive = seekValue !== null
  const [display, setDisplay] = React.useState(0)
  React.useEffect(() => {
    if (seekActive) return
    let raf: number
    const loop = () => {
      setDisplay(progressRef.current)
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [seekActive, progressRef])

  const value = seekActive ? (seekValue as number) : display
  return (
    <div className="relative w-full">
      {range && (
        <div
          className="absolute inset-y-0 rounded-sm bg-amber-500/25 border-x-2 border-amber-500 pointer-events-none"
          style={{ left: `${range.start * 100}%`, width: `${(range.end - range.start) * 100}%` }}
        />
      )}
      {ticks && ticks.length > 0 && (
        <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 pointer-events-none">
          {ticks.map((t, i) => (
            <span
              key={i}
              className="absolute top-1/2 -translate-y-1/2 w-px h-2.5 bg-foreground/40"
              style={{ left: `${t * 100}%` }}
            />
          ))}
        </div>
      )}
      <input
        type="range"
        min={0}
        max={1}
        step={0.001}
        value={value}
        onPointerDown={onSeekStart}
        onChange={(e) => {
          // With the keyboard there is no pointer down: the first key starts the seek.
          if (!seekActive) onSeekStart()
          onSeek(parseFloat(e.target.value))
        }}
        className="relative w-full accent-primary cursor-pointer bg-transparent"
        aria-label={m.timeline}
        aria-valuetext={`${Math.round(value * 100)}%`}
      />
    </div>
  )
}

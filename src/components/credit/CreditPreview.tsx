"use client"

import * as React from "react"
import { createPortal } from "react-dom"
import { usePanel } from "@tessellae/react"
import {
  Play,
  Pause,
  RotateCcw,
  Maximize2,
  Minimize2,
  Download,
  Upload,
  Eye,
  Video,
  Repeat,
  SquareDashedBottom,
  SquareDashed,
  SkipBack,
  SkipForward,
  X,
} from "lucide-react"

// Broadcast-style guide margins, as a fraction of the stage inset on each edge.
const ACTION_SAFE_INSET = 0.05 // 90% box
const TITLE_SAFE_INSET = 0.1 // 80% box

function SafeMarginsOverlay() {
  const box = (inset: number): React.CSSProperties => ({
    position: "absolute",
    top: `${inset * 100}%`,
    left: `${inset * 100}%`,
    right: `${inset * 100}%`,
    bottom: `${inset * 100}%`,
    border: "1px dashed rgba(255,255,255,0.6)",
    boxShadow: "0 0 0 1px rgba(0,0,0,0.35)",
    pointerEvents: "none",
  })
  return (
    <div className="absolute inset-0 z-20 pointer-events-none" aria-hidden>
      <div style={box(ACTION_SAFE_INSET)} />
      <div style={box(TITLE_SAFE_INSET)} />
    </div>
  )
}
import { undo, useCreditStore } from "@/lib/credit/store"
import { useShallow } from "zustand/react/shallow"
import { ScrollCredits } from "./ScrollCredits"
import { AppearingCredits, getVisibleItems } from "./AppearingCredits"
import { TimelineBar } from "./TimelineBar"
import { getAppearItemDuration, getAppearSlotDuration } from "@/lib/credit/appearing"
import { scrollProgressForItem, activeItemIndexAtProgress, getScrollDurationSec } from "@/lib/credit/scroll"
import { resolveOverlay } from "@/lib/credit/overlay"
import { itemProgressBounds } from "@/lib/credit/timeline"
import { isInteractiveTarget } from "@/lib/credit/keyboard"
import { normalizeRange, type PieceTiming } from "@/lib/credit/exportSettings"
import { safeFileName } from "@/lib/credit/fileName"
import { useMessages } from "@/lib/i18n"
import { ExportDialog } from "./ExportDialog"
import { onUndoKey } from "@/components/HeaderControls"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { toast } from "sonner"

export function CreditPreview() {
  const m = useMessages()
  const { items, config, isPlaying, isFullscreen, previewKey, updateConfig, setPlaying, setFullscreen, restartPreview, exportProject, importProject, projectName, setProjectName } = useCreditStore(
    useShallow((s) => ({ items: s.items, config: s.config, isPlaying: s.isPlaying, isFullscreen: s.isFullscreen, previewKey: s.previewKey, updateConfig: s.updateConfig, setPlaying: s.setPlaying, setFullscreen: s.setFullscreen, restartPreview: s.restartPreview, exportProject: s.exportProject, importProject: s.importProject, projectName: s.projectName, setProjectName: s.setProjectName })),
  )

  const stageRef = React.useRef<HTMLDivElement>(null)
  const stageAreaRef = React.useRef<HTMLDivElement>(null)
  const exportStageRef = React.useRef<HTMLDivElement>(null)
  const fileInputRef = React.useRef<HTMLInputElement>(null)
  const [scale, setScale] = React.useState(1)
  // The window the panel is in: the main one, or a separate one of the dock.
  const [win, setWin] = React.useState<Window>(() => window)
  usePanel({ onAfterMove: () => setWin(stageAreaRef.current?.ownerDocument.defaultView ?? window) })
  const [exportOpen, setExportOpen] = React.useState(false)
  const [exportProgress, setExportProgress] = React.useState<number | null>(null)
  const [timing, setTiming] = React.useState<PieceTiming>({ play: 10, hold: 0 })

  // Timeline state
  const progressRef = React.useRef(0)
  const [manualSeek, setManualSeek] = React.useState<number | null>(null)
  // In/out points for exporting only part of the piece (timeline fractions, not saved).
  const [inPoint, setInPoint] = React.useState<number | null>(null)
  const [outPoint, setOutPoint] = React.useState<number | null>(null)
  const exportRange = normalizeRange(inPoint, outPoint)
  const markIn = () => {
    const p = manualSeek ?? progressRef.current
    if (outPoint !== null && p >= outPoint) return void toast.error(m.inAfterOut)
    setInPoint(p)
  }
  const markOut = () => {
    const p = manualSeek ?? progressRef.current
    if (inPoint !== null && p <= inPoint) return void toast.error(m.outBeforeIn)
    setOutPoint(p)
  }
  const [currentItemIndex, setCurrentItemIndex] = React.useState(0)

  // Scroll geometry reported by the visible ScrollCredits (for seek + active item).
  const scrollLayoutRef = React.useRef<{
    offsets: { id: string; top: number; height: number }[]
    contentHeight: number
    containerHeight: number
  } | null>(null)
  const seekTarget = useCreditStore((s) => s.seekTarget)
  const setActiveItem = useCreditStore((s) => s.setActiveItem)

  // Stable callbacks: inline lambdas here would re-trigger ScrollCredits' measure
  // effect (new ResizeObserver) on every render.
  const handleProgressChange = React.useCallback((p: number) => { progressRef.current = p }, [])
  const handleLayoutChange = React.useCallback(
    (l: NonNullable<typeof scrollLayoutRef.current>) => { scrollLayoutRef.current = l },
    [],
  )

  const navBounds = React.useMemo(
    () => itemProgressBounds(getVisibleItems(items).map((i) => getAppearSlotDuration(i, config))),
    [items, config],
  )
  const navCount = navBounds.length

  const seekToItem = (idx: number) => {
    const b = navBounds[idx]
    if (!b) return
    setPlaying(false)
    // Land with the item whole, just before it starts to leave.
    const item = getVisibleItems(items)[idx]
    const settled = (getAppearItemDuration(item, config) / getAppearSlotDuration(item, config)) * 0.999
    setManualSeek(b.start + (b.end - b.start) * settled)
    setCurrentItemIndex(idx)
  }

  // Double-click on a list row requests a seek to that item.
  React.useEffect(() => {
    if (!seekTarget) return
    if (config.mode === "appearing") {
      const visible = getVisibleItems(items)
      const idx = visible.findIndex((i) => i.id === seekTarget.id)
      // eslint-disable-next-line react-hooks/set-state-in-effect -- reacciona a un evento efímero del store (seekTarget); patrón verificado
      if (idx >= 0) seekToItem(idx) // no-op si el item no es visible (spacer/divider)
      return
    }
    // scroll: usar la geometría real medida
    const layout = scrollLayoutRef.current
    if (!layout) return
    const off = layout.offsets.find((o) => o.id === seekTarget.id)
    if (!off) return
    let p = scrollProgressForItem(
      off.top, off.height, layout.contentHeight, layout.containerHeight,
      config.scrollDirection, 0.5,
    )
    // Overlays trigger at that point at opacity 0: land once the fade-in is done.
    const target = items.find((i) => i.id === seekTarget.id)
    const scrollSec = getScrollDurationSec(layout.contentHeight, layout.containerHeight, config.scrollSpeed)
    if (target?.type === "overlay" && scrollSec > 0) {
      p = Math.min(1, p + resolveOverlay(target).fade / scrollSec)
    }
    setPlaying(false)
    setManualSeek(p)
  }, [seekTarget]) // eslint-disable-line react-hooks/exhaustive-deps

  // Active item in appearing mode: map the visible index to its id.
  React.useEffect(() => {
    if (config.mode !== "appearing") return
    const visible = getVisibleItems(items)
    setActiveItem(visible[currentItemIndex]?.id ?? null)
  }, [config.mode, items, currentItemIndex, setActiveItem])

  // Active item in scroll mode: own RAF over the real geometry. During scrubbing
  // ScrollCredits doesn't emit onProgressChange, so prefer the live scrub value;
  // manualSeek is state, invisible to the RAF closure, so mirror it in a ref.
  const manualSeekRef = React.useRef<number | null>(manualSeek)
  React.useEffect(() => { manualSeekRef.current = manualSeek }, [manualSeek])

  React.useEffect(() => {
    if (config.mode !== "scroll") return
    let raf: number
    const tick = () => {
      const layout = scrollLayoutRef.current
      if (layout && layout.offsets.length > 0) {
        const p = manualSeekRef.current !== null ? manualSeekRef.current : progressRef.current
        const idx = activeItemIndexAtProgress(
          layout.offsets, layout.contentHeight, layout.containerHeight,
          config.scrollDirection, p, 0.5,
        )
        const id = idx >= 0 ? layout.offsets[idx].id : null
        setActiveItem(id) // no-op interno si no cambia
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [config.mode, config.scrollDirection, setActiveItem])

  // Calculate scale to fit stage inside container
  React.useEffect(() => {
    const updateScale = () => {
      const container = stageAreaRef.current
      if (!container) return
      // Use the container's content box (excluding padding) for accurate fitting
      const cs = getComputedStyle(container)
      const cw = container.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)
      const ch = container.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom)
      if (cw <= 0 || ch <= 0) return
      const scaleX = cw / config.stageWidth
      const scaleY = ch / config.stageHeight
      // In fullscreen the stage grows to fit the screen; in the editor it never upscales.
      const s = Math.min(scaleX, scaleY, win.document.fullscreenElement ? Infinity : 1)
      setScale(s)
    }
    updateScale()
    // Use ResizeObserver for more reliable container size tracking
    const ro = new ResizeObserver(updateScale)
    if (stageAreaRef.current) {
      ro.observe(stageAreaRef.current)
    }
    win.addEventListener("resize", updateScale)
    return () => {
      win.removeEventListener("resize", updateScale)
      ro.disconnect()
    }
  }, [config.stageWidth, config.stageHeight, isFullscreen, win])

  // Auto-start playing on mount
  React.useEffect(() => {
    setPlaying(true)
  }, [setPlaying])

  // Spacebar toggles play/pause, except while typing in a field or focusing a control.
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== "Space" && e.key !== " ") return
      if (isInteractiveTarget(e.target)) return
      e.preventDefault()
      const next = !useCreditStore.getState().isPlaying
      setPlaying(next)
      if (next) setManualSeek(null)
    }
    // The main window always, for the other panels, and the preview's own.
    const windows = new Set([window, win])
    windows.forEach((w) => w.addEventListener("keydown", onKey))
    // Undo is heard by the header in the main window.
    if (win !== window) win.addEventListener("keydown", onUndoKey, true)
    return () => {
      windows.forEach((w) => w.removeEventListener("keydown", onKey))
      if (win !== window) win.removeEventListener("keydown", onUndoKey, true)
    }
  }, [setPlaying, win])

  // Fullscreen change detection
  React.useEffect(() => {
    const handler = () => {
      if (!win.document.fullscreenElement) setFullscreen(false)
    }
    // Going to another window leaves fullscreen, and that window says nothing.
    handler()
    win.document.addEventListener("fullscreenchange", handler)
    return () => win.document.removeEventListener("fullscreenchange", handler)
  }, [setFullscreen, win])

  const toggleFullscreen = async () => {
    if (!win.document.fullscreenElement) {
      try {
        // Fullscreen goes on the stage's container: the browser forces the fullscreen
        // element to the screen size, which would re-lay the stage out at the screen's ratio.
        await stageAreaRef.current?.requestFullscreen()
        setFullscreen(true)
      } catch {
        toast.error(m.fullscreenFailed)
      }
    } else {
      await win.document.exitFullscreen()
      setFullscreen(false)
    }
  }

  const handleExport = () => {
    const json = exportProject()
    const blob = new Blob([json], { type: "application/json" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `${safeFileName(projectName)}.json`
    a.click()
    URL.revokeObjectURL(url)
    toast.success(m.projectExported)
  }

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      const ok = importProject(reader.result as string)
      if (ok) toast.success(m.projectImported, { action: { label: m.undo, onClick: undo } })
      else toast.error(m.invalidFile)
    }
    reader.readAsText(file)
    e.target.value = ""
  }

  return (
    <div className="flex flex-col h-full">
      {/* Top bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 p-3 border-b">
        <div className="flex items-center gap-2 flex-1 min-w-48">
          <Eye className="h-4 w-4 text-muted-foreground shrink-0" />
          <Input
            value={projectName}
            onChange={(e) => setProjectName(e.target.value)}
            aria-label={m.projectName}
            className="h-8 text-sm max-w-xs"
          />
        </div>
        <div className="flex items-center gap-1">
          <input
            ref={fileInputRef}
            type="file"
            accept=".json"
            aria-label={m.import}
            onChange={handleImport}
            className="hidden"
          />
          <Button size="sm" variant="ghost" className="h-8" onClick={() => fileInputRef.current?.click()}>
            <Upload className="h-3.5 w-3.5 mr-1" />
            {m.import}
          </Button>
          <Button size="sm" variant="ghost" className="h-8" onClick={handleExport} title={m.exportProjectHint}>
            <Download className="h-3.5 w-3.5 mr-1" />
            {m.exportProject}
          </Button>
          <Button
            size="sm"
            className="h-8"
            onClick={() => setExportOpen(true)}
          >
            <Video className="h-3.5 w-3.5 mr-1" />
            {m.exportVideo}
          </Button>
        </div>
      </div>

      {/* Stage area */}
      <div
        ref={stageAreaRef}
        className={`flex-1 flex items-center justify-center overflow-hidden ${isFullscreen ? "bg-black" : "bg-muted/30 p-4"}`}
      >
        <div
          ref={stageRef}
          className="relative shadow-2xl"
          style={{
            width: `${config.stageWidth}px`,
            height: `${config.stageHeight}px`,
            transform: `scale(${scale})`,
            transformOrigin: "center center",
            // Prevent flexbox from shrinking the stage below its declared size.
            // The visual scaling is handled by transform, the logical size must remain
            // intact so that the credits component measures the correct dimensions.
            flexShrink: 0,
          }}
        >
          {config.mode === "scroll" ? (
            <ScrollCredits
              items={items}
              config={config}
              isPlaying={isPlaying}
              restartKey={previewKey}
              manualProgress={manualSeek}
              onProgressChange={handleProgressChange}
              onLayoutChange={handleLayoutChange}
            />
          ) : (
            <AppearingCredits
              items={items}
              config={config}
              isPlaying={isPlaying}
              restartKey={previewKey}
              manualProgress={manualSeek}
              onProgressChange={handleProgressChange}
              onIndexChange={setCurrentItemIndex}
            />
          )}
          {config.showSafeMargins && <SafeMarginsOverlay />}
        </div>
      </div>

      {/* Timeline */}
      <div className="flex items-center gap-2 px-3 pt-2">
        {config.mode === "appearing" && (
          <Button size="icon" variant="ghost" className="h-7 w-7 shrink-0"
            onClick={() => seekToItem(Math.max(0, currentItemIndex - 1))}
            disabled={currentItemIndex <= 0} title={m.prevItem} aria-label={m.prevItem}>
            <SkipBack className="h-4 w-4" />
          </Button>
        )}
        <TimelineBar
          progressRef={progressRef}
          seekValue={manualSeek}
          onSeekStart={() => { setPlaying(false); setManualSeek(progressRef.current) }}
          onSeek={(v) => setManualSeek(v)}
          ticks={config.mode === "appearing" ? navBounds.map((b) => b.start) : undefined}
          range={exportRange}
        />
        {config.mode === "appearing" && (
          <>
            <Button size="icon" variant="ghost" className="h-7 w-7 shrink-0"
              onClick={() => seekToItem(Math.min(navCount - 1, currentItemIndex + 1))}
              disabled={currentItemIndex >= navCount - 1} title={m.nextItem} aria-label={m.nextItem}>
              <SkipForward className="h-4 w-4" />
            </Button>
            <span className="text-[10px] text-muted-foreground tabular-nums shrink-0 w-12 text-right">
              {navCount > 0 ? `${Math.min(currentItemIndex, navCount - 1) + 1} / ${navCount}` : "0 / 0"}
            </span>
          </>
        )}
        <Button size="sm" variant={inPoint !== null ? "secondary" : "ghost"} className="h-7 px-2 text-xs shrink-0"
          onClick={markIn} title={m.markInHint}>
          {m.markIn}
        </Button>
        <Button size="sm" variant={outPoint !== null ? "secondary" : "ghost"} className="h-7 px-2 text-xs shrink-0"
          onClick={markOut} title={m.markOutHint}>
          {m.markOut}
        </Button>
        {(inPoint !== null || outPoint !== null) && (
          <Button size="icon" variant="ghost" className="h-7 w-7 shrink-0"
            onClick={() => { setInPoint(null); setOutPoint(null) }} title={m.clearRange} aria-label={m.clearRange}>
            <X className="h-4 w-4" />
          </Button>
        )}
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center justify-center gap-2 p-3 border-t bg-background">
        <Button
          size="sm"
          variant={isPlaying ? "default" : "outline"}
          onClick={() => {
            const next = !isPlaying
            setPlaying(next)
            if (next) setManualSeek(null) // resume: clear the frozen seek (ScrollCredits seeds from it)
          }}
        >
          {isPlaying ? <Pause className="h-4 w-4 mr-1" /> : <Play className="h-4 w-4 mr-1" />}
          {isPlaying ? m.pause : m.play}
        </Button>
        <Button size="sm" variant="outline" onClick={() => { setManualSeek(null); restartPreview() }}>
          <RotateCcw className="h-4 w-4 mr-1" />
          {m.restart}
        </Button>
        <Button
          size="sm"
          variant={config.loop ? "default" : "outline"}
          aria-pressed={config.loop}
          onClick={() => updateConfig({ loop: !config.loop })}
          title={m.loopHint}
        >
          <Repeat className="h-4 w-4 mr-1" />
          {m.loop}
        </Button>
        <Button
          size="sm"
          variant={config.showSafeMargins ? "default" : "outline"}
          aria-pressed={config.showSafeMargins}
          onClick={() => updateConfig({ showSafeMargins: !config.showSafeMargins })}
          title={m.guideHint}
        >
          <SquareDashedBottom className="h-4 w-4 mr-1" />
          {m.guide}
        </Button>
        <Button
          size="sm"
          variant={config.respectSafeMargins ? "default" : "outline"}
          aria-pressed={config.respectSafeMargins}
          onClick={() => updateConfig({ respectSafeMargins: !config.respectSafeMargins })}
          title={m.respectHint}
        >
          <SquareDashed className="h-4 w-4 mr-1" />
          {m.respect}
        </Button>
        <Button size="sm" variant="outline" onClick={toggleFullscreen}>
          {isFullscreen ? <Minimize2 className="h-4 w-4 mr-1" /> : <Maximize2 className="h-4 w-4 mr-1" />}
          {m.fullscreen}
        </Button>
      </div>

      {/* A separate window cannot bring the main one to the front. */}
      {exportOpen && win !== window && (
        <p role="status" className="px-3 pb-3 text-center text-xs text-muted-foreground">
          {m.exportInMain}
        </p>
      )}

      {/* Hidden export stage at full resolution (offscreen but rendered). In the
          body, not in the panel: the dock does not paint hidden panels, and the
          export must not depend on where this one is. */}
      {createPortal(
        <div
          aria-hidden
          style={{
            position: "fixed",
            left: `-${config.stageWidth + 100}px`,
            top: 0,
            width: `${config.stageWidth}px`,
            height: `${config.stageHeight}px`,
            pointerEvents: "none",
            // Keep visible (opacity 1) so html-to-image can capture it correctly
            // but moved offscreen so the user doesn't see it
            opacity: 1,
            zIndex: -1,
          }}
        >
          <div ref={exportStageRef} style={{ width: "100%", height: "100%" }}>
            {config.mode === "scroll" ? (
              <ScrollCredits
                items={items}
                config={config}
                isPlaying={false}
                restartKey={previewKey}
                manualProgress={exportProgress}
                onTimingChange={setTiming}
                virtualize
              />
            ) : (
              <AppearingCredits
                items={items}
                config={config}
                isPlaying={false}
                restartKey={previewKey}
                manualProgress={exportProgress}
                onTimingChange={setTiming}
              />
            )}
          </div>
        </div>,
        document.body,
      )}

      {/* Export dialog */}
      <ExportDialog
        open={exportOpen}
        onOpenChange={(o) => {
          setExportOpen(o)
          if (!o) setExportProgress(null)
        }}
        stageRef={exportStageRef}
        setManualProgress={setExportProgress}
        timing={timing}
        range={exportRange}
      />
    </div>
  )
}

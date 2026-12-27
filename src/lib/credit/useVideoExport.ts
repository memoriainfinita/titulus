"use client"

import * as React from "react"
import { FFmpeg } from "@ffmpeg/ffmpeg"
import { toBlobURL } from "@ffmpeg/util"
import { toPng } from "html-to-image"
import { CreditConfig, CreditItem, FontItem } from "@/lib/credit/types"
import { FrameFonts, prepareFrameFonts } from "@/lib/credit/fontEmbed"
import { usedFamilies } from "@/lib/credit/fonts"
import { ffmpegArgs, VideoFormat } from "@/lib/credit/ffmpegArgs"
import { exportWithWebCodecs } from "@/lib/credit/webcodecsExport"
import { exportScrollStrip } from "@/lib/credit/stripExport"
import { ExportQuality, ExportRange, frameProgress, frameWindow, PieceTiming } from "@/lib/credit/exportSettings"
import { messages } from "@/lib/i18n"

export interface ExportOptions {
  // "webcodecs": toCanvas + hardware H.264 (MP4 only). "ffmpeg": PNG frames + FFmpeg-wasm.
  // "strip": capture the scroll block once, compose frames (experimental, scroll + MP4 only).
  engine: "webcodecs" | "ffmpeg" | "strip"
  fps: number
  width: number
  height: number
  // Raster scale multiplier applied at capture time (1 = stage resolution).
  // The logical width/height stay the same so text layout is unchanged.
  pixelRatio: number
  format: VideoFormat
  quality: ExportQuality
  timing: PieceTiming
  // Only this part of the timeline (in/out points); null = the whole piece.
  range: ExportRange | null
  // Go on when a font of the project could not be downloaded.
  allowMissingFonts?: boolean
}

export interface ExportProgress {
  phase: "idle" | "fonts" | "loading-ffmpeg" | "capturing" | "encoding" | "rendering" | "finalizing" | "done" | "error"
  currentFrame: number
  totalFrames: number
  message: string
  // 0-1
  overallProgress: number
  // With phase "error": the export stopped because of the fonts, and can go on without them.
  missingFonts?: boolean
}

const IDLE: ExportProgress = { phase: "idle", currentFrame: 0, totalFrames: 0, message: "", overallProgress: 0 }

const FFMPEG_BASE_URL = "https://unpkg.com/@ffmpeg/core@0.12.6/dist/umd"

class MissingFontsError extends Error {}
class CancelledError extends Error {}

export function useVideoExport() {
  const [isExporting, setIsExporting] = React.useState(false)
  const [progress, setProgress] = React.useState<ExportProgress>(IDLE)
  const ffmpegRef = React.useRef<FFmpeg | null>(null)
  const cancelRef = React.useRef(false)

  const loadFfmpeg = React.useCallback(async () => {
    if (ffmpegRef.current) return ffmpegRef.current
    const ffmpeg = new FFmpeg()
    ffmpeg.on("progress", ({ progress: p }) => {
      if (p < 0 || p > 1) return
      setProgress((prev) =>
        prev.phase === "encoding"
          ? {
              ...prev,
              overallProgress: 0.6 + p * 0.35, // capturing is 0-0.6, encoding is 0.6-0.95
              message: messages().phaseEncoding((p * 100).toFixed(0)),
            }
          : prev,
      )
    })
    try {
      await ffmpeg.load({
        coreURL: await toBlobURL(`${FFMPEG_BASE_URL}/ffmpeg-core.js`, "text/javascript"),
        wasmURL: await toBlobURL(`${FFMPEG_BASE_URL}/ffmpeg-core.wasm`, "application/wasm"),
      })
    } catch (err) {
      console.error("[titulus] ffmpeg load failed", err)
      throw new Error(messages().errFfmpegLoad)
    }
    ffmpegRef.current = ffmpeg
    return ffmpeg
  }, [])

  const exportWithFfmpeg = React.useCallback(
    async (
      stageElement: HTMLElement,
      config: CreditConfig,
      options: ExportOptions,
      fonts: FrameFonts,
      setManualProgress: (p: number | null) => void,
    ): Promise<Blob> => {
      const m = messages()
      const checkCancelled = () => {
        if (cancelRef.current) throw new CancelledError()
      }
      setProgress({ ...IDLE, phase: "loading-ffmpeg", message: m.phaseLoadingFfmpeg, overallProgress: 0.02 })
      const ffmpeg = await loadFfmpeg()
      checkCancelled()

      const frames = frameWindow(options.timing, options.fps, options.range)
      const totalFrames = frames.count
      const frameName = (i: number) => `frame_${String(i).padStart(5, "0")}.png`

      // Frames left in ffmpeg's memory by an export that did not finish.
      for (const f of await ffmpeg.listDir("/")) {
        if (/^frame_\d+\.png$/.test(f.name)) await ffmpeg.deleteFile(f.name)
      }

      const capturing = (done: number) =>
        setProgress({
          phase: "capturing",
          currentFrame: done,
          totalFrames,
          message: m.phaseCapturing(done, totalFrames),
          overallProgress: 0.05 + (done / totalFrames) * 0.55,
        })
      capturing(0)

      for (let i = 0; i < totalFrames; i++) {
        checkCancelled()
        setManualProgress(frameProgress(i, frames, options.fps, options.timing))

        // Wait for React to paint (two RAFs ensure layout is committed)
        await new Promise<void>((resolve) => {
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
        })
        // Small extra delay for fonts/images to settle
        await new Promise((r) => setTimeout(r, 16))

        let dataUrl: string
        try {
          dataUrl = await toPng(stageElement, {
            width: options.width,
            height: options.height,
            pixelRatio: options.pixelRatio,
            fontEmbedCSS: fonts.cssFor(stageElement),
            skipFonts: true,
            backgroundColor: config.useGradient ? undefined : config.backgroundColor,
          })
        } catch (err) {
          console.error("[titulus] frame capture failed", err)
          throw new Error(m.errFrame(i))
        }
        const png = await (await fetch(dataUrl)).arrayBuffer()
        await ffmpeg.writeFile(frameName(i), new Uint8Array(png))
        capturing(i + 1)

        // Yield to UI thread so the progress bar updates
        await new Promise((r) => setTimeout(r, 0))
      }
      checkCancelled()

      setProgress({
        phase: "encoding",
        currentFrame: totalFrames,
        totalFrames,
        message: m.phaseEncoding("0"),
        overallProgress: 0.6,
      })
      const output = `output.${options.format}`
      const log: string[] = []
      const onLog = ({ message }: { message: string }) => {
        log.push(message)
        if (log.length > 20) log.shift()
      }
      ffmpeg.on("log", onLog)
      const code = await ffmpeg.exec(
        ffmpegArgs(
          options.format,
          options.quality,
          { width: options.width * options.pixelRatio, height: options.height * options.pixelRatio, fps: options.fps },
          output,
        ),
      )
      ffmpeg.off("log", onLog)
      if (code !== 0) {
        console.error(`[titulus] ffmpeg exited with ${code}\n${log.join("\n")}`)
        throw new Error(m.errEncode)
      }

      setProgress({
        phase: "finalizing",
        currentFrame: totalFrames,
        totalFrames,
        message: m.phaseFinalizing,
        overallProgress: 0.97,
      })
      const data = await ffmpeg.readFile(output)
      if (data.length === 0) throw new Error(m.errEncode)
      const blob = new Blob([data as BlobPart], { type: `video/${options.format}` })

      for (let i = 0; i < totalFrames; i++) await ffmpeg.deleteFile(frameName(i))
      await ffmpeg.deleteFile(output)
      return blob
    },
    [loadFfmpeg],
  )

  const dropFfmpeg = () => {
    ffmpegRef.current?.terminate()
    ffmpegRef.current = null
  }

  const exportVideo = React.useCallback(
    async (
      stageElement: HTMLElement,
      project: { items: CreditItem[]; config: CreditConfig; fonts: FontItem[] },
      options: ExportOptions,
      // Function to set manual progress on the credits component (0-1)
      setManualProgress: (p: number | null) => void,
    ): Promise<Blob | null> => {
      const m = messages()
      const { items, config } = project
      cancelRef.current = false
      setIsExporting(true)
      try {
        setProgress({ ...IDLE, phase: "fonts", message: m.phaseFonts })
        const fonts = await prepareFrameFonts(project.fonts, usedFamilies(items, config))
        if (cancelRef.current) throw new CancelledError()
        if (fonts.missing.length > 0 && !options.allowMissingFonts) {
          throw new MissingFontsError(m.errMissingFonts(fonts.missing.join(", ")))
        }

        let blob: Blob | null
        if (options.engine === "ffmpeg") {
          blob = await exportWithFfmpeg(stageElement, config, options, fonts, setManualProgress)
        } else {
          const shared = {
            stageElement,
            pixelRatio: options.pixelRatio,
            fps: options.fps,
            quality: options.quality,
            timing: options.timing,
            range: options.range,
            fonts,
            setManualProgress,
            isCancelled: () => cancelRef.current,
            onProgress: (phase: "rendering" | "finalizing", done: number, total: number, overall: number) =>
              setProgress({
                phase,
                currentFrame: done,
                totalFrames: total,
                message: phase === "rendering" ? m.phaseRendering(done, total) : m.phaseFinalizing,
                overallProgress: overall,
              }),
          }
          blob =
            options.engine === "strip"
              ? await exportScrollStrip({ ...shared, items, config })
              : await exportWithWebCodecs({
                  ...shared,
                  width: options.width,
                  height: options.height,
                  backgroundColor: config.useGradient ? undefined : config.backgroundColor,
                })
        }
        if (!blob || cancelRef.current) throw new CancelledError()
        setProgress({ ...IDLE, phase: "done", message: m.phaseDone, overallProgress: 1 })
        return blob
      } catch (err) {
        // Cancelling during encoding terminates the ffmpeg worker, which makes
        // the pending call reject: report a cancel, not an error.
        if (cancelRef.current || err instanceof CancelledError) {
          setProgress(IDLE)
          return null
        }
        console.error("[titulus] export failed", err)
        // An instance that failed (out of memory, for one) cannot be trusted again.
        if (options.engine === "ffmpeg" && !(err instanceof MissingFontsError)) dropFfmpeg()
        setProgress({
          ...IDLE,
          phase: "error",
          message: err instanceof Error && err.message ? err.message : m.errUnknown,
          missingFonts: err instanceof MissingFontsError,
        })
        return null
      } finally {
        setIsExporting(false)
      }
    },
    [exportWithFfmpeg],
  )

  const cancelExport = React.useCallback(() => {
    cancelRef.current = true
    // During ffmpeg.exec the capture-loop check never runs, so kill the worker
    // to abort the encode. A terminated instance can't be reused: drop it and
    // let the next export load a fresh one.
    dropFfmpeg()
  }, [])

  const reset = React.useCallback(() => setProgress(IDLE), [])

  return { isExporting, progress, exportVideo, cancelExport, reset }
}

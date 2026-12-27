import type { ExportQuality } from "./exportSettings"

export type VideoFormat = "mp4" | "webm"

// What each quality level means for each codec. The dialog shows it as it is here.
// WebM is VP8: the VP9 encoder of ffmpeg.wasm (core 0.12.6 and 0.12.10) crashes
// with any settings.
export const FFMPEG_QUALITY: Record<VideoFormat, Record<ExportQuality, { crf: number; speed: string }>> = {
  mp4: {
    fast: { crf: 28, speed: "ultrafast" },
    balanced: { crf: 23, speed: "veryfast" },
    high: { crf: 18, speed: "medium" },
  },
  webm: {
    fast: { crf: 30, speed: "realtime" },
    balanced: { crf: 16, speed: "good" },
    high: { crf: 6, speed: "good" },
  },
}

const VP8_CPU_USED: Record<ExportQuality, string> = { fast: "8", balanced: "3", high: "1" }

export interface VideoSize { width: number; height: number; fps: number }

export function ffmpegArgs(format: VideoFormat, quality: ExportQuality, size: VideoSize, output: string): string[] {
  const { crf, speed } = FFMPEG_QUALITY[format][quality]
  // In VP8 the bitrate is the ceiling of the CRF, so it has to grow with the video.
  const ceiling = Math.round(Math.max(2_000_000, size.width * size.height * size.fps * 0.25))
  const codec =
    format === "mp4"
      ? ["-c:v", "libx264", "-preset", speed, "-crf", String(crf), "-movflags", "+faststart"]
      : ["-c:v", "libvpx", "-deadline", speed, "-cpu-used", VP8_CPU_USED[quality], "-crf", String(crf), "-b:v", String(ceiling)]
  return [
    "-framerate", String(size.fps),
    "-i", "frame_%05d.png",
    // yuv420p needs even dimensions, and a scaled stage may not have them.
    "-vf", "scale=trunc(iw/2)*2:trunc(ih/2)*2",
    ...codec,
    "-pix_fmt", "yuv420p",
    output,
  ]
}

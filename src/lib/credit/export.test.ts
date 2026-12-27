import { describe, it, expect } from "vitest"
import { ffmpegArgs } from "./ffmpegArgs"
import { hasContent } from "./content"
import { safeFileName } from "./fileName"
import { setLang } from "@/lib/i18n"

describe("ffmpegArgs", () => {
  const value = (args: string[], flag: string) => args[args.indexOf(flag) + 1]

  const hd = { width: 1280, height: 720, fps: 30 }

  it("WebM follows the quality and the size instead of a fixed bitrate", () => {
    const crf = (["fast", "balanced", "high"] as const).map((q) => Number(value(ffmpegArgs("webm", q, hd, "o.webm"), "-crf")))
    expect(crf).toEqual([30, 16, 6])
    expect(value(ffmpegArgs("webm", "high", hd, "o.webm"), "-b:v")).toBe("6912000")
    expect(value(ffmpegArgs("webm", "high", { width: 2560, height: 1440, fps: 30 }, "o.webm"), "-b:v")).toBe("27648000")
  })

  it("both formats come out in yuv420p at even sizes", () => {
    for (const f of ["mp4", "webm"] as const) {
      const args = ffmpegArgs(f, "balanced", hd, "out")
      expect(value(args, "-pix_fmt")).toBe("yuv420p")
      expect(value(args, "-vf")).toContain("trunc(iw/2)*2")
      expect(args.at(-1)).toBe("out")
    }
  })
})

describe("hasContent", () => {
  it("needs something to show in the mode", () => {
    expect(hasContent([], "scroll")).toBe(false)
    expect(hasContent([{ id: "1", type: "text", text: " \n" }, { id: "2", type: "image", text: "" }, { id: "3", type: "spacer", text: "" }], "scroll")).toBe(false)
    expect(hasContent([{ id: "1", type: "divider", text: "" }], "scroll")).toBe(true)
    expect(hasContent([{ id: "1", type: "divider", text: "" }], "appearing")).toBe(false)
    expect(hasContent([{ id: "1", type: "text", text: "Hola" }], "appearing")).toBe(true)
  })
})

describe("safeFileName", () => {
  it("keeps accents and other alphabets", () => {
    setLang("es")
    expect(safeFileName("Mi Película: Edición 2")).toBe("mi-película-edición-2")
    expect(safeFileName("映画/テスト")).toBe("映画-テスト")
    expect(safeFileName(" ?? ")).toBe("creditos")
  })
})

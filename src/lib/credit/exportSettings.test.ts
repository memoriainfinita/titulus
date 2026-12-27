import { describe, it, expect } from "vitest"
import { evenDimension, WEBCODECS_QUALITY, frameTiming, renderingProgress, normalizeRange, frameWindow, frameProgress } from "./exportSettings"

describe("evenDimension", () => {
  it("keeps even numbers unchanged", () => {
    expect(evenDimension(1920)).toBe(1920)
  })

  it("rounds odd and fractional values to even", () => {
    expect(evenDimension(1920 * 1.5)).toBe(2880)
    expect(evenDimension(1081)).toBe(1082)
    expect(evenDimension(1621.5)).toBe(1622)
  })

  it("never returns less than 2", () => {
    expect(evenDimension(0)).toBe(2)
  })
})

describe("WEBCODECS_QUALITY", () => {
  it("maps fast to medium", () => {
    expect(WEBCODECS_QUALITY.fast).toBe("medium")
  })

  it("maps balanced to high", () => {
    expect(WEBCODECS_QUALITY.balanced).toBe("high")
  })

  it("maps high to very-high", () => {
    expect(WEBCODECS_QUALITY.high).toBe("very-high")
  })
})

describe("frameTiming", () => {
  it("derives timestamp and duration from index and fps", () => {
    expect(frameTiming(0, 30)).toEqual({ timestamp: 0, duration: 1 / 30 })
    expect(frameTiming(30, 30)).toEqual({ timestamp: 1, duration: 1 / 30 })
  })
})

describe("renderingProgress", () => {
  it("scales frames done to the 0-0.95 range", () => {
    expect(renderingProgress(0, 100)).toBe(0)
    expect(renderingProgress(50, 100)).toBeCloseTo(0.475)
    expect(renderingProgress(100, 100)).toBeCloseTo(0.95)
  })

  it("returns 0 when there are no frames", () => {
    expect(renderingProgress(0, 0)).toBe(0)
  })
})

describe("normalizeRange", () => {
  it("returns null when no point is set", () => {
    expect(normalizeRange(null, null)).toBeNull()
  })

  it("fills a missing point with the start or the end", () => {
    expect(normalizeRange(0.3, null)).toEqual({ start: 0.3, end: 1 })
    expect(normalizeRange(null, 0.6)).toEqual({ start: 0, end: 0.6 })
  })

  it("clamps to 0-1", () => {
    expect(normalizeRange(-0.2, 1.4)).toEqual({ start: 0, end: 1 })
  })

  it("returns null when the in point is not before the out point", () => {
    expect(normalizeRange(0.5, 0.5)).toBeNull()
    expect(normalizeRange(0.7, 0.2)).toBeNull()
  })
})

describe("frameWindow", () => {
  const plain = (play: number) => ({ play, hold: 0 })

  it("without a range covers the piece and its still tail", () => {
    expect(frameWindow(plain(38.05), 30, null)).toEqual({ first: 0, count: 1142 })
    expect(frameWindow({ play: 10, hold: 3 }, 30, null)).toEqual({ first: 0, count: 390 })
  })

  it("the full range equals no range", () => {
    const t = { play: 10, hold: 3 }
    expect(frameWindow(t, 30, { start: 0, end: 1 })).toEqual(frameWindow(t, 30, null))
  })

  it("maps a range onto the frames of the full export, by time", () => {
    expect(frameWindow({ play: 10, hold: 5 }, 10, { start: 0.25, end: 0.5 })).toEqual({ first: 25, count: 26 })
  })

  it("a range shorter than a frame still yields one frame", () => {
    expect(frameWindow(plain(10), 10, { start: 0.251, end: 0.252 }).count).toBe(1)
  })
})

describe("frameProgress", () => {
  it("goes at the speed of the piece, whatever the tail", () => {
    for (const hold of [0, 3]) {
      const t = { play: 10, hold }
      const w = frameWindow(t, 30, null)
      expect(frameProgress(0, w, 30, t)).toBe(0)
      expect(frameProgress(150, w, 30, t)).toBeCloseTo(0.5) // 5 s of 10
    }
  })

  it("stays at the end during the tail", () => {
    const t = { play: 10, hold: 3 }
    const w = frameWindow(t, 30, null)
    expect(frameProgress(300, w, 30, t)).toBe(1)
    expect(frameProgress(w.count - 1, w, 30, t)).toBe(1)
  })

  it("with a range starts at the in point", () => {
    const t = { play: 10, hold: 3 }
    const w = frameWindow(t, 10, { start: 0.25, end: 0.5 })
    expect(frameProgress(0, w, 10, t)).toBeCloseTo(0.25)
    expect(frameProgress(w.count - 1, w, 10, t)).toBeCloseTo(0.5)
  })

  it("returns 0 for an empty piece", () => {
    expect(frameProgress(0, { first: 0, count: 1 }, 30, { play: 0, hold: 0 })).toBe(0)
  })
})

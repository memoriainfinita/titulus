import { describe, it, expect } from "vitest"
import { changeTarget, createHistory, type Project } from "./history"
import { DEFAULT_CONFIG } from "./types"

const base: Project = {
  items: [{ id: "a", type: "text", text: "A" }, { id: "b", type: "text", text: "B" }],
  config: DEFAULT_CONFIG,
  fonts: [],
  projectName: "P",
  userPresets: [],
}
const withConfig = (p: Project, patch: Partial<Project["config"]>): Project => ({ ...p, config: { ...p.config, ...patch } })
const withText = (p: Project, id: string, text: string): Project => ({
  ...p,
  items: p.items.map((i) => (i.id === id ? { ...i, text, rich: [[{ text }]] } : i)),
})

function run(steps: [Project, number][]) {
  let t = 0
  const history = createHistory({ mergeMs: 600, now: () => t })
  let prev = base
  for (const [next, at] of steps) {
    t = at
    history.record(prev, next)
    prev = next
  }
  return { history, last: prev }
}

describe("createHistory", () => {
  it("a slider drag is one step", () => {
    const s1 = withConfig(base, { fontSize: 40 })
    const s2 = withConfig(s1, { fontSize: 41 })
    const s3 = withConfig(s2, { fontSize: 42 })
    const { history, last } = run([[s1, 0], [s2, 100], [s3, 200]])
    expect(history.undo(last)).toBe(base)
    expect(history.canUndo).toBe(false)
  })

  it("a pause, or another setting, starts a new step", () => {
    const s1 = withConfig(base, { fontSize: 40 })
    const s2 = withConfig(s1, { fontSize: 41 })
    const s3 = withConfig(s2, { lineHeight: 2 })
    const { history, last } = run([[s1, 0], [s2, 1000], [s3, 1100]])
    expect(history.undo(last)).toBe(s2)
    expect(history.undo(s2)).toBe(s1)
    expect(history.undo(s1)).toBe(base)
  })

  it("typing in two credits is two steps, however fast", () => {
    const s1 = withText(base, "a", "A1")
    const s2 = withText(s1, "b", "B1")
    const { history, last } = run([[s1, 0], [s2, 50]])
    expect(history.undo(last)).toBe(s1)
  })

  it("two quick deletions are two steps", () => {
    const s1 = { ...base, items: base.items.slice(1) }
    const s2 = { ...base, items: [] }
    const { history, last } = run([[s1, 0], [s2, 50]])
    expect(history.undo(last)).toBe(s1)
  })

  it("keeps up to the limit", () => {
    const history = createHistory({ limit: 2, now: () => 0 })
    const list = [0, 1, 2, 3].map((n) => ({ ...base, items: [], projectName: `P${n}` }))
    for (let i = 1; i < list.length; i++) history.record(list[i - 1], { ...list[i], items: [...list[i].items] })
    expect(history.undo(list[3])).toBe(list[2])
    expect(history.undo(list[2])).toBe(list[1])
    expect(history.undo(list[1])).toBeNull()
  })
})

describe("changeTarget", () => {
  it("switches never merge", () => {
    expect(changeTarget(base, withConfig(base, { loop: false }))).toBeNull()
  })
})

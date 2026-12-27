// Undo and redo for the whole project. A step keeps the previous project by
// reference: the store never mutates, so unchanged parts (images, fonts) are shared.

import type { CreditConfig, CreditItem, FontItem, UserPreset } from "./types"

export interface Project {
  items: CreditItem[]
  config: CreditConfig
  fonts: FontItem[]
  projectName: string
  userPresets: UserPreset[]
}

const KEYS = ["items", "config", "fonts", "projectName", "userPresets"] as const

export function pickProject(s: Project): Project {
  return { items: s.items, config: s.config, fonts: s.fonts, projectName: s.projectName, userPresets: s.userPresets }
}

export function sameProject(a: Project, b: Project): boolean {
  return KEYS.every((k) => Object.is(a[k], b[k]))
}

function changedKeys(a: object, b: object): string[] {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)])
  return [...keys].filter((k) => !Object.is((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k])).sort()
}

// What a change touches, when it is the kind that repeats while dragging a
// slider or typing: one field of the settings, one field of an item, the name.
// null for anything else (add, delete, reorder, import): always a step of its own.
export function changeTarget(a: Project, b: Project): string | null {
  const parts = KEYS.filter((k) => !Object.is(a[k], b[k]))
  if (parts.length !== 1) return null
  if (parts[0] === "projectName") return "projectName"
  if (parts[0] === "config") {
    const keys = changedKeys(a.config, b.config)
    // Switches change at once: two quick clicks are two steps.
    if (keys.some((k) => typeof b.config[k as keyof CreditConfig] === "boolean")) return null
    return `config:${keys.join()}`
  }
  if (parts[0] === "items" && a.items.length === b.items.length) {
    const changed = b.items.filter((item, i) => item !== a.items[i])
    if (changed.length !== 1) return null
    const before = a.items.find((i) => i.id === changed[0].id)
    if (!before) return null
    const keys = changedKeys(before, changed[0])
    if (keys.some((k) => typeof changed[0][k as keyof CreditItem] === "boolean")) return null
    return `item:${changed[0].id}:${keys.filter((k) => k !== "text").join()}`
  }
  return null
}

export interface HistoryOptions {
  limit?: number
  // Changes to the same target closer than this are one step.
  mergeMs?: number
  now?: () => number
}

export function createHistory({ limit = 100, mergeMs = 600, now = () => Date.now() }: HistoryOptions = {}) {
  let past: Project[] = []
  let future: Project[] = []
  let lastTarget: string | null = null
  let lastTime = 0

  return {
    record(prev: Project, next: Project) {
      if (sameProject(prev, next)) return
      const target = changeTarget(prev, next)
      const t = now()
      const merges = target !== null && target === lastTarget && t - lastTime < mergeMs && past.length > 0
      lastTarget = target
      lastTime = t
      future = []
      if (merges) return
      past.push(prev)
      if (past.length > limit) past.shift()
    },
    undo(present: Project): Project | null {
      const prev = past.pop()
      if (!prev) return null
      future.push(present)
      lastTarget = null
      return prev
    },
    redo(present: Project): Project | null {
      const next = future.pop()
      if (!next) return null
      past.push(present)
      lastTarget = null
      return next
    },
    clear() {
      past = []
      future = []
      lastTarget = null
    },
    get canUndo() { return past.length > 0 },
    get canRedo() { return future.length > 0 },
  }
}

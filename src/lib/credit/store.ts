"use client"

import { create } from "zustand"
import { persist } from "zustand/middleware"
import { v4 as uuid } from "uuid"
import {
  CreditItem,
  CreditItemType,
  CreditConfig,
  DEFAULT_CONFIG,
  defaultItems,
  FontItem,
  Alignment,
  UserPreset,
} from "./types"
import { plainToRich, richToPlain } from "./rich"
import { isPlainObject, sanitizeConfig, sanitizeFonts, sanitizeItems, sanitizePresets } from "./sanitize"
import { createHistory, pickProject, type Project } from "./history"
import { presetLook, type PresetId } from "./presets"
import { createProjectStorage, indexedDbBackend, memoryBackend } from "./persistStorage"
import { createTabLock } from "./tabLock"
import { getLang, messages } from "@/lib/i18n"
import { toast } from "sonner"

const hasIndexedDb = typeof indexedDB !== "undefined"

// Why the project is not being saved, if it is not.
export const useSaveStatus = create<{ status: "ok" | "load-failed" | "other-tab" }>()(() => ({ status: "ok" }))

let lastErrorToast = 0
const projectStorage = createProjectStorage<Project>({
  backend: hasIndexedDb ? indexedDbBackend("titulus") : memoryBackend(),
  legacy: hasIndexedDb ? window.localStorage : null,
  debounceMs: 300,
  onError: (error, what) => {
    console.error(`[titulus] ${what} failed`, error)
    if (what === "load") return useSaveStatus.setState({ status: "load-failed" })
    if (Date.now() - lastErrorToast < 10_000) return
    lastErrorToast = Date.now()
    toast.error(messages().saveFailed)
  },
})

if (hasIndexedDb) {
  // Best effort: ask the browser not to evict the saved project under storage pressure.
  navigator.storage?.persist?.().catch(() => {})
  // Don't lose the last debounced change when the tab closes.
  window.addEventListener("pagehide", () => { void projectStorage.flush() })
}

interface CreditState {
  // Data
  items: CreditItem[]
  config: CreditConfig
  fonts: FontItem[]
  userPresets: UserPreset[]
  selectedItemId: string | null
  seekTarget: { id: string; nonce: number } | null
  activeItemId: string | null
  projectName: string

  // UI state (not persisted)
  isPlaying: boolean
  isFullscreen: boolean
  previewKey: number // bump to force preview remount
  _hasHydrated: boolean // true once persist has rehydrated from IndexedDB

  // Actions
  addItem: (type: CreditItemType, text?: string, index?: number) => void
  updateItem: (id: string, patch: Partial<CreditItem>) => void
  removeItem: (id: string) => void
  duplicateItem: (id: string) => void
  moveItem: (id: string, direction: "up" | "down") => void
  reorderItems: (fromId: string, toId: string) => void
  selectItem: (id: string | null) => void
  requestSeek: (id: string) => void
  setActiveItem: (id: string | null) => void
  clearItems: () => void
  loadItems: (items: CreditItem[]) => void

  updateConfig: (patch: Partial<CreditConfig>) => void
  resetConfig: () => void

  saveUserPreset: (name: string) => void
  deleteUserPreset: (id: string) => void
  applyUserPreset: (id: string) => void
  applyPreset: (id: PresetId) => void

  addFont: (font: FontItem) => void
  removeFont: (id: string) => void
  updateFont: (id: string, patch: Partial<FontItem>) => void

  setPlaying: (playing: boolean) => void
  setFullscreen: (fs: boolean) => void
  restartPreview: () => void
  setProjectName: (name: string) => void

  // Export / Import
  exportProject: () => string
  importProject: (json: string) => boolean
}

const DEFAULT_FONTS: FontItem[] = [
  {
    id: "font-inter",
    name: "Inter",
    source: "google",
    family: "'Inter', sans-serif",
    category: "sans-serif",
    weights: ["300", "400", "500", "600", "700", "800", "900"],
  },
  {
    id: "font-roboto",
    name: "Roboto",
    source: "google",
    family: "'Roboto', sans-serif",
    category: "sans-serif",
    weights: ["100", "300", "400", "500", "700", "900"],
  },
  {
    id: "font-playfair",
    name: "Playfair Display",
    source: "google",
    family: "'Playfair Display', serif",
    category: "serif",
    weights: ["400", "500", "600", "700", "800", "900"],
  },
  {
    id: "font-montserrat",
    name: "Montserrat",
    source: "google",
    family: "'Montserrat', sans-serif",
    category: "sans-serif",
    weights: ["100", "200", "300", "400", "500", "600", "700", "800", "900"],
  },
  {
    id: "font-cinzel",
    name: "Cinzel",
    source: "google",
    family: "'Cinzel', serif",
    category: "serif",
    weights: ["400", "500", "600", "700", "800", "900"],
  },
  {
    id: "font-bebas",
    name: "Bebas Neue",
    source: "google",
    family: "'Bebas Neue', sans-serif",
    category: "display",
    weights: ["400"],
  },
  {
    id: "font-oswald",
    name: "Oswald",
    source: "google",
    family: "'Oswald', sans-serif",
    category: "sans-serif",
    weights: ["200", "300", "400", "500", "600", "700"],
  },
  {
    id: "font-cormorant",
    name: "Cormorant Garamond",
    source: "google",
    family: "'Cormorant Garamond', serif",
    category: "serif",
    weights: ["300", "400", "500", "600", "700"],
  },
  {
    id: "font-dancing",
    name: "Dancing Script",
    source: "google",
    family: "'Dancing Script', cursive",
    category: "handwriting",
    weights: ["400", "500", "600", "700"],
  },
  {
    id: "font-abril",
    name: "Abril Fatface",
    source: "google",
    family: "'Abril Fatface', serif",
    category: "display",
    weights: ["400"],
  },
]

export const useCreditStore = create<CreditState>()(
  persist(
    (set, get) => ({
      items: defaultItems(getLang()),
      config: DEFAULT_CONFIG,
      fonts: DEFAULT_FONTS,
      userPresets: [],
      selectedItemId: null,
      seekTarget: null,
      activeItemId: null,
      projectName: messages().defaultProjectName,

      isPlaying: false,
      isFullscreen: false,
      previewKey: 0,
      _hasHydrated: false,

      addItem: (type, text, index) => {
        const resolved = text ?? (type === "text" ? messages().newText : "")
        const newItem: CreditItem =
          type === "text"
            ? { id: uuid(), type, text: resolved, rich: plainToRich(resolved) }
            : { id: uuid(), type, text: resolved }
        set((state) => {
          if (index === undefined) {
            return { items: [...state.items, newItem], selectedItemId: newItem.id }
          }
          const newItems = [...state.items]
          newItems.splice(index, 0, newItem)
          return { items: newItems, selectedItemId: newItem.id }
        })
      },

      updateItem: (id, patch) =>
        set((state) => ({
          items: state.items.map((item) => {
            if (item.id !== id) return item
            const next = { ...item, ...patch }
            // rich is the source of truth for text items: text is derived.
            if (patch.rich) next.text = richToPlain(patch.rich)
            return next
          }),
        })),

      removeItem: (id) =>
        set((state) => ({
          items: state.items.filter((item) => item.id !== id),
          selectedItemId: state.selectedItemId === id ? null : state.selectedItemId,
        })),

      duplicateItem: (id) =>
        set((state) => {
          const idx = state.items.findIndex((i) => i.id === id)
          if (idx === -1) return state
          const original = state.items[idx]
          const copy: CreditItem = { ...original, id: uuid() }
          const newItems = [...state.items]
          newItems.splice(idx + 1, 0, copy)
          return { items: newItems, selectedItemId: copy.id }
        }),

      moveItem: (id, direction) =>
        set((state) => {
          const idx = state.items.findIndex((i) => i.id === id)
          if (idx === -1) return state
          const targetIdx = direction === "up" ? idx - 1 : idx + 1
          if (targetIdx < 0 || targetIdx >= state.items.length) return state
          const newItems = [...state.items]
          ;[newItems[idx], newItems[targetIdx]] = [newItems[targetIdx], newItems[idx]]
          return { items: newItems }
        }),

      reorderItems: (fromId, toId) =>
        set((state) => {
          const fromIdx = state.items.findIndex((i) => i.id === fromId)
          const toIdx = state.items.findIndex((i) => i.id === toId)
          if (fromIdx === -1 || toIdx === -1 || fromIdx === toIdx) return state
          const newItems = [...state.items]
          const [moved] = newItems.splice(fromIdx, 1)
          newItems.splice(toIdx, 0, moved)
          return { items: newItems }
        }),

      selectItem: (id) => set({ selectedItemId: id }),

      requestSeek: (id) =>
        set((s) => ({ seekTarget: { id, nonce: (s.seekTarget?.nonce ?? 0) + 1 } })),

      setActiveItem: (id) =>
        set((s) => (s.activeItemId === id ? s : { activeItemId: id })),

      clearItems: () => set({ items: [], selectedItemId: null }),

      loadItems: (items) => set({ items, selectedItemId: null }),

      updateConfig: (patch) =>
        set((state) => ({ config: { ...state.config, ...patch } })),

      resetConfig: () => set({ config: DEFAULT_CONFIG }),

      saveUserPreset: (name) =>
        set((state) => ({
          userPresets: [
            ...state.userPresets,
            { id: uuid(), name, config: { ...state.config }, createdAt: Date.now() },
          ],
        })),

      deleteUserPreset: (id) =>
        set((state) => ({
          userPresets: state.userPresets.filter((p) => p.id !== id),
        })),

      applyUserPreset: (id) =>
        set((state) => {
          const preset = state.userPresets.find((p) => p.id === id)
          if (!preset) return state
          return { config: { ...DEFAULT_CONFIG, ...preset.config } }
        }),

      applyPreset: (id) =>
        set((state) => {
          const look = presetLook(id)
          // Its typeface may have been removed from the list, and only listed ones are loaded.
          const missing = state.fonts.some((f) => f.family === look.fontFamily)
            ? undefined
            : DEFAULT_FONTS.find((f) => f.family === look.fontFamily)
          return {
            config: { ...state.config, ...look },
            ...(missing && { fonts: [...state.fonts, missing] }),
          }
        }),

      addFont: (font) => set((state) => ({ fonts: [...state.fonts, font] })),

      removeFont: (id) =>
        set((state) => ({ fonts: state.fonts.filter((f) => f.id !== id) })),

      updateFont: (id, patch) =>
        set((state) => ({
          fonts: state.fonts.map((f) => (f.id === id ? { ...f, ...patch } : f)),
        })),

      setPlaying: (isPlaying) => set({ isPlaying }),
      setFullscreen: (isFullscreen) => set({ isFullscreen }),
      restartPreview: () => set((state) => ({ previewKey: state.previewKey + 1, isPlaying: true })),
      setProjectName: (projectName) => set({ projectName }),

      exportProject: () => {
        const { items, config, fonts, projectName } = get()
        return JSON.stringify(
          { version: 1, projectName, items, config, fonts },
          null,
          2,
        )
      },

      importProject: (json) => {
        try {
          const parsed = JSON.parse(json)
          const items = sanitizeItems(parsed.items)
          if (!items || !isPlainObject(parsed.config)) return false
          set({
            items,
            config: sanitizeConfig(parsed.config),
            fonts: sanitizeFonts(parsed.fonts) ?? DEFAULT_FONTS,
            projectName:
              typeof parsed.projectName === "string" && parsed.projectName
                ? parsed.projectName
                : messages().importedProjectName,
            selectedItemId: null,
          })
          return true
        } catch {
          return false
        }
      },
    }),
    {
      name: "titulus-store",
      storage: projectStorage,
      // Don't persist runtime UI state
      partialize: (state: CreditState): Project => pickProject(state),
      merge: (persisted, current) => {
        // Nothing saved yet: keep what there is.
        if (!isPlainObject(persisted)) return current
        const { items, config, fonts, projectName, userPresets } = persisted
        return {
          ...current,
          items: sanitizeItems(items, { drop: true }) ?? current.items,
          config: sanitizeConfig(config),
          fonts: sanitizeFonts(fonts) ?? current.fonts,
          projectName: typeof projectName === "string" ? projectName : current.projectName,
          userPresets: sanitizePresets(userPresets),
        }
      },
      onRehydrateStorage: () => (_state, error) => {
        if (error) {
          console.error("[titulus] load failed", error)
          useSaveStatus.setState({ status: "load-failed" })
        }
        // The first load is where the history starts; later ones can be undone.
        if (!useCreditStore.getState()._hasHydrated) clearHistory()
        // Open in any case: without this the app stays at the loading screen.
        useCreditStore.setState({ _hasHydrated: true })
      },
    },
  ),
)

// ---- Undo and redo ----

const history = createHistory()
export const useHistory = create<{ canUndo: boolean; canRedo: boolean }>()(() => ({ canUndo: false, canRedo: false }))
const publishHistory = () => {
  const { canUndo, canRedo } = history
  const now = useHistory.getState()
  if (now.canUndo !== canUndo || now.canRedo !== canRedo) useHistory.setState({ canUndo, canRedo })
}

let restoring = false
useCreditStore.subscribe((state, prev) => {
  if (restoring) return
  history.record(pickProject(prev), pickProject(state))
  publishHistory()
})

function clearHistory() {
  history.clear()
  publishHistory()
}

function restore(project: Project | null) {
  if (!project) return
  restoring = true
  useCreditStore.setState((s) => ({
    ...project,
    selectedItemId: project.items.some((i) => i.id === s.selectedItemId) ? s.selectedItemId : null,
  }))
  restoring = false
  publishHistory()
}

export const undo = () => restore(history.undo(pickProject(useCreditStore.getState())))
export const redo = () => restore(history.redo(pickProject(useCreditStore.getState())))

// ---- Saving from one tab only ----

let isOwner = !hasIndexedDb

// Read the saved project again and go on saving from there. What this tab had is
// one undo away.
export async function reloadProject() {
  useSaveStatus.setState({ status: "ok" })
  await useCreditStore.persist.rehydrate()
  if (useSaveStatus.getState().status !== "ok") return
  if (!isOwner) return useSaveStatus.setState({ status: "other-tab" })
  projectStorage.setWritable(true)
  useCreditStore.setState({}) // runs the save, for when there was nothing saved
}

const tabLock = hasIndexedDb
  ? createTabLock({
      name: "titulus-project",
      locks: navigator.locks ?? null,
      channel: typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel("titulus-project"),
      onOwned: (first) => {
        isOwner = true
        if (!first) void reloadProject()
      },
      onOther: () => {
        isOwner = false
        projectStorage.setWritable(false)
        useSaveStatus.setState({ status: "other-tab" })
      },
      beforeRelease: () => projectStorage.flush(),
    })
  : null
tabLock?.start()

export const takeOverProject = () => tabLock?.takeOver()

// Resolve alignment for an item
export function resolveAlignment(item: CreditItem, config: CreditConfig): Alignment {
  return item.align ?? config.alignment
}

import { build, createDock, type Where } from "@tessellae/core"
import { en, indexedDbStorage, type DomPanelType } from "@tessellae/dom"
import { es } from "@tessellae/dom/messages/es"
import { getLang, messages } from "@/lib/i18n"

const m = messages()
const phoneName = (getLang() === "es" ? es : en).mobile.layoutName

// Everywhere but a separate window: their menus and dialogs open in the body of the main one.
const IN_MAIN_WINDOW: readonly Where[] = ["tabs", "stack", "grid", "documents", "floating", "edge", "sheet"]

const types: DomPanelType[] = [
  { id: "credits", name: m.panelCredits, single: true, containers: IN_MAIN_WINDOW, size: { min: 240 } },
  {
    id: "preview",
    name: m.panelPreview,
    single: true,
    // It holds import, export and the transport: without it the app is stuck.
    permissions: { close: false },
    // The one that takes the space left over.
    size: { min: 360, priority: 1 },
  },
  { id: "inspector", name: m.panelInspector, single: true, containers: IN_MAIN_WINDOW, size: { min: 280 } },
]

// Browser only: import it from a component loaded without server rendering.
export const dock = createDock({
  types,
  // A database of its own: the default one is shared by every app of the origin,
  // and on GitHub Pages all of them have the same.
  storage: indexedDbStorage({ name: "main", database: "titulus-layout" }),
  // Floating, as it comes by default, the preview is too small to work with.
  prefs: { closedWindow: "place" },
  mobileName: phoneName,
  // The three panels side by side need 880 px; below that, one at a time.
  widths: [{ id: "phone", max: 899, mobile: true }, { id: "desktop" }],
  layouts: [
    {
      id: "desktop",
      name: m.layoutDesktop,
      widths: ["desktop"],
      main: build.split(
        "inline",
        [22, build.tabs(["credits"], { id: "start" })],
        [48, build.tabs(["preview"], { id: "center" })],
        [30, build.tabs(["inspector"], { id: "end" })],
      ),
    },
    {
      id: "phone",
      name: phoneName(),
      presentation: "mobile",
      widths: ["phone"],
      main: build.tabs(["preview", "credits", "inspector"]),
    },
  ],
})

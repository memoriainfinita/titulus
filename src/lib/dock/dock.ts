import { build, createDock, type Where } from "@tessellae/core"
import { indexedDbStorage, type DomPanelType } from "@tessellae/dom"
import { es } from "@tessellae/dom/messages/es"

// Everywhere but a separate window: their menus and dialogs open in the body of the main one.
const IN_MAIN_WINDOW: readonly Where[] = ["tabs", "stack", "grid", "documents", "floating", "edge", "sheet"]

const types: DomPanelType[] = [
  { id: "credits", name: "Créditos", single: true, containers: IN_MAIN_WINDOW, size: { min: 240 } },
  {
    id: "preview",
    name: "Vista previa",
    single: true,
    // It holds import, export and the transport: without it the app is stuck.
    permissions: { close: false },
    // The one that takes the space left over.
    size: { min: 360, priority: 1 },
  },
  { id: "inspector", name: "Configuración", single: true, containers: IN_MAIN_WINDOW, size: { min: 280 } },
]

// Browser only: import it from a component loaded without server rendering.
export const dock = createDock({
  types,
  // A database of its own: the default one is shared by every app of the origin,
  // and on GitHub Pages all of them have the same.
  storage: indexedDbStorage({ name: "main", database: "titulus-layout" }),
  // Floating, as it comes by default, the preview is too small to work with.
  prefs: { closedWindow: "place" },
  mobileName: es.mobile.layoutName,
  // The three panels side by side need 880 px; below that, one at a time.
  widths: [{ id: "phone", max: 899, mobile: true }, { id: "desktop" }],
  layouts: [
    {
      id: "desktop",
      name: "Escritorio",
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
      name: "Móvil",
      presentation: "mobile",
      widths: ["phone"],
      main: build.tabs(["preview", "credits", "inspector"]),
    },
  ],
})

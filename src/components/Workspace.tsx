"use client"

import { es } from "@tessellae/dom/messages/es"
import { LayoutButton, TessellaeDock } from "@tessellae/react"
import { CreditEditor } from "@/components/credit/CreditEditor"
import { CreditPreview } from "@/components/credit/CreditPreview"
import { InspectorPanel } from "@/components/credit/ConfigPanel"
import { dock } from "@/lib/dock/dock"

const panels = { credits: CreditEditor, preview: CreditPreview, inspector: InspectorPanel }

export function Workspace() {
  return (
    <TessellaeDock
      dock={dock}
      panels={panels}
      messages={es}
      lang="es"
      exportName="titulus"
      className="flex-1 min-h-0"
    />
  )
}

export function WorkspaceLayoutButton() {
  return <LayoutButton dock={dock} />
}

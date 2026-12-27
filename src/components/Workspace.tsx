"use client"

import * as React from "react"
import { es } from "@tessellae/dom/messages/es"
import { LayoutButton, TessellaeDock, usePanel } from "@tessellae/react"
import { CreditEditor } from "@/components/credit/CreditEditor"
import { CreditPreview } from "@/components/credit/CreditPreview"
import { InspectorPanel } from "@/components/credit/ConfigPanel"
import { dock } from "@/lib/dock/dock"
import { useLang, useMessages, type Messages } from "@/lib/i18n"

// The dock takes the names of its panels once: from then on each panel says its
// own, in the language of the moment.
function titled(name: keyof Pick<Messages, "panelCredits" | "panelPreview" | "panelInspector">, Content: React.ComponentType) {
  return function TitledPanel() {
    const { setTitle } = usePanel()
    const title = useMessages()[name]
    React.useEffect(() => { setTitle(title) }, [setTitle, title])
    return <Content />
  }
}

const panels = {
  credits: titled("panelCredits", CreditEditor),
  preview: titled("panelPreview", CreditPreview),
  inspector: titled("panelInspector", InspectorPanel),
}

export function Workspace() {
  const lang = useLang()
  return (
    <TessellaeDock
      dock={dock}
      panels={panels}
      messages={lang === "es" ? es : undefined}
      lang={lang}
      exportName="titulus"
      className="flex-1 min-h-0"
    />
  )
}

export function WorkspaceLayoutButton() {
  return <LayoutButton dock={dock} />
}

"use client"

import * as React from "react"
import dynamic from "next/dynamic"
import { PresetBar } from "@/components/credit/ConfigPanel"
import { FontLoader } from "@/components/credit/FontManager"
import { ThemeToggle } from "@/components/theme-toggle"
import { Film, Sparkles } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { useCreditStore } from "@/lib/credit/store"

// The dock reads IndexedDB as soon as it is created: never on the server.
const Workspace = dynamic(() => import("@/components/Workspace").then((m) => m.Workspace), { ssr: false })
const WorkspaceLayoutButton = dynamic(
  () => import("@/components/Workspace").then((m) => m.WorkspaceLayoutButton),
  { ssr: false },
)

export default function Home() {
  // Wait for zustand/persist to rehydrate before rendering the editor/preview,
  // so the persisted project doesn't flash the DEFAULT_ITEMS first.
  const hasHydrated = useCreditStore((s) => s._hasHydrated)

  return (
    <div className="h-screen flex flex-col bg-background">
      <FontLoader />

      {/* Header */}
      <header className="flex items-center justify-between px-4 py-2.5 border-b bg-card shrink-0">
        <div className="flex items-center gap-3">
          <div className="flex items-center justify-center w-9 h-9 rounded-md bg-primary text-primary-foreground">
            <Film className="h-5 w-5" />
          </div>
          <div>
            <h1 className="font-bold text-base leading-tight">TITULUS</h1>
            <p className="text-xs text-muted-foreground leading-tight">
              Generador profesional de títulos de crédito
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className="hidden md:flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="text-xs text-muted-foreground">Presets:</span>
          </div>
          <PresetBar />
          <WorkspaceLayoutButton />
          <ThemeToggle />
          <Badge variant="secondary" className="hidden sm:inline-flex text-xs">
            v1.0
          </Badge>
        </div>
      </header>

      {hasHydrated ? (
        <Workspace />
      ) : (
        <div className="flex-1 flex items-center justify-center text-muted-foreground">
          <Film className="h-5 w-5 animate-pulse" />
        </div>
      )}
    </div>
  )
}

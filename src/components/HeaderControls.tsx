"use client"

import * as React from "react"
import { Redo2, TriangleAlert, Undo2 } from "lucide-react"
import { redo, reloadProject, takeOverProject, undo, useHistory, useSaveStatus } from "@/lib/credit/store"
import { LANGUAGES, setLang, useLang, useMessages, type Lang } from "@/lib/i18n"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

// Ctrl+Z everywhere, also in the fields: what they hold is the project. Not in
// the ones that keep a draft (data-own-undo), nor with a dialog open.
export function onUndoKey(e: KeyboardEvent) {
  if (!(e.ctrlKey || e.metaKey) || e.altKey) return
  const key = e.key.toLowerCase()
  const action = key === "z" ? (e.shiftKey ? redo : undo) : key === "y" && !e.shiftKey ? redo : null
  if (!action) return
  if ((e.target as HTMLElement | null)?.closest?.("[data-own-undo]")) return
  if (document.querySelector('[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"]')) return
  e.preventDefault()
  e.stopPropagation()
  action()
}

export function UndoButtons() {
  const m = useMessages()
  const { canUndo, canRedo } = useHistory()

  React.useEffect(() => {
    window.addEventListener("keydown", onUndoKey, true)
    return () => window.removeEventListener("keydown", onUndoKey, true)
  }, [])

  return (
    <div className="flex items-center">
      <Button variant="ghost" size="icon" className="h-8 w-8" disabled={!canUndo} onClick={undo}
        aria-label={m.undo} title={`${m.undo} (Ctrl+Z)`}>
        <Undo2 className="h-4 w-4" />
      </Button>
      <Button variant="ghost" size="icon" className="h-8 w-8" disabled={!canRedo} onClick={redo}
        aria-label={m.redo} title={`${m.redo} (Ctrl+Shift+Z)`}>
        <Redo2 className="h-4 w-4" />
      </Button>
    </div>
  )
}

export function LanguageMenu() {
  const m = useMessages()
  const lang = useLang()

  // The page is prerendered in Spanish.
  React.useEffect(() => { document.documentElement.lang = lang }, [lang])

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="sm" className="h-8 px-2 text-xs uppercase" title={m.language}
          aria-label={`${m.language}: ${LANGUAGES.find((l) => l.id === lang)?.name}`}>
          {lang}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuRadioGroup value={lang} onValueChange={(v) => setLang(v as Lang)}>
          {LANGUAGES.map((l) => (
            <DropdownMenuRadioItem key={l.id} value={l.id} lang={l.id}>{l.name}</DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

// Why the project is not being saved, and the way out.
export function SaveBanner() {
  const m = useMessages()
  const status = useSaveStatus((s) => s.status)
  if (status === "ok") return null
  const other = status === "other-tab"
  return (
    <div role="alert" className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-amber-300 bg-amber-100 px-4 py-2 text-sm text-amber-950 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100 shrink-0">
      <TriangleAlert className="h-4 w-4 shrink-0" />
      <span className="flex-1 min-w-48">{other ? m.otherTab : m.loadFailed}</span>
      <Button size="sm" variant="outline" className="h-7 text-foreground"
        onClick={other ? takeOverProject : () => void reloadProject()}>
        {other ? m.editHere : m.retry}
      </Button>
    </div>
  )
}

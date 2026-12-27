"use client"

import * as React from "react"
import { es, type Messages } from "./es"
import { en } from "./en"

export type Lang = "es" | "en"
export type { Messages }

export const LANGUAGES: { id: Lang; name: string }[] = [
  { id: "es", name: "Español" },
  { id: "en", name: "English" },
]

const DICTIONARIES: Record<Lang, Messages> = { es, en }
const STORAGE_KEY = "titulus-lang"

// The first of the browser's languages the app has; English when it has none.
export function pickLang(saved: string | null, languages: readonly string[]): Lang {
  if (saved === "es" || saved === "en") return saved
  for (const tag of languages) {
    const base = tag.toLowerCase().split("-")[0]
    if (base === "es" || base === "en") return base
  }
  return "en"
}

let current: Lang | null = null
const listeners = new Set<() => void>()

export function getLang(): Lang {
  if (current) return current
  if (typeof window === "undefined") return "es" // the prerendered page is in Spanish
  let saved: string | null = null
  try { saved = localStorage.getItem(STORAGE_KEY) } catch { /* storage blocked */ }
  current = pickLang(saved, navigator.languages ?? [navigator.language])
  return current
}

export function setLang(lang: Lang) {
  current = lang
  try { localStorage.setItem(STORAGE_KEY, lang) } catch { /* storage blocked */ }
  listeners.forEach((l) => l())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

// Outside components (store, export engines). In components, use useMessages.
export const messages = (): Messages => DICTIONARIES[getLang()]

export function useLang(): Lang {
  return React.useSyncExternalStore(subscribe, getLang, () => "es")
}

export function useMessages(): Messages {
  return DICTIONARIES[useLang()]
}

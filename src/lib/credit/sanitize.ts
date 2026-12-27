// Repairs project data that comes from outside (imported JSON, saved state): a
// field with the wrong shape falls back to its default instead of reaching the
// render, where it could leave the app unable to open.

import { v4 as uuid } from "uuid"
import {
  ANIMATION_TYPES,
  CreditConfig,
  CreditItem,
  CreditItemType,
  DEFAULT_CONFIG,
  FontItem,
  Rich,
  RichRun,
  RichStyle,
  UserPreset,
} from "./types"
import { cssFamilyName } from "./fonts"
import { isValidRich, richToPlain, splitRunLines } from "./rich"

type Dict = Record<string, unknown>

export function isPlainObject(x: unknown): x is Dict {
  return typeof x === "object" && x !== null && !Array.isArray(x)
}

const ITEM_TYPES: readonly CreditItemType[] = ["text", "spacer", "divider", "image", "overlay"]
const ALIGNMENTS = ["left", "center", "right"]
const DIVIDER_STYLES = ["solid", "dashed", "dotted"]

const isNumber = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x)
const isString = (x: unknown): x is string => typeof x === "string"
const isBoolean = (x: unknown): x is boolean => typeof x === "boolean"
const oneOf = (values: readonly string[]) => (x: unknown) => isString(x) && values.includes(x)
const between = (min: number, max: number) => (x: unknown) => isNumber(x) && x >= min && x <= max
// Files live inside the project. An address would be a request to a third party.
const isDataUrl = (x: unknown) => isString(x) && x.startsWith("data:")

type Check = (x: unknown) => boolean

// Checks beyond "same type as the default".
const CONFIG_CHECKS: Partial<Record<keyof CreditConfig, Check>> = {
  mode: oneOf(["scroll", "appearing"]),
  fontWeight: between(1, 1000),
  fontSize: between(1, 2000),
  lineHeight: between(0.1, 20),
  backgroundImage: (x) => x === "" || isDataUrl(x),
  backgroundImageFit: oneOf(["cover", "contain"]),
  alignment: oneOf(ALIGNMENTS),
  dividerStyle: oneOf(DIVIDER_STYLES),
  scrollSpeed: between(0.1, 100000),
  scrollDirection: oneOf(["up", "down"]),
  endPause: between(0, 3600),
  animationType: oneOf(ANIMATION_TYPES),
  animationDuration: between(0, 3600),
  pauseDuration: between(0, 3600),
  typewriterSpeed: between(1, 60000),
  lineRevealInterval: between(0.01, 3600),
  stageWidth: between(16, 16384),
  stageHeight: between(16, 16384),
  stageRatio: oneOf(["16:9", "21:9", "4:3", "9:16", "1:1", "custom"]),
}

// Every config field, valid: the given value or the default. Unknown fields go.
export function sanitizeConfig(raw: unknown): CreditConfig {
  if (!isPlainObject(raw)) return { ...DEFAULT_CONFIG }
  const out: Dict = {}
  for (const key of Object.keys(DEFAULT_CONFIG) as (keyof CreditConfig)[]) {
    const fallback = DEFAULT_CONFIG[key]
    const value = raw[key]
    const sameType = typeof value === typeof fallback && (typeof value !== "number" || Number.isFinite(value))
    out[key] = sameType && (CONFIG_CHECKS[key]?.(value) ?? true) ? value : fallback
  }
  return out as unknown as CreditConfig
}

const ITEM_CHECKS: Record<Exclude<keyof CreditItem, "id" | "type" | "text" | "rich">, Check> = {
  align: oneOf(ALIGNMENTS),
  uppercase: isBoolean,
  pauseOverride: isNumber,
  textBlur: isNumber,
  useTextShadow: isBoolean,
  textShadowColor: isString,
  textShadowBlur: isNumber,
  textShadowX: isNumber,
  textShadowY: isNumber,
  textShadowOpacity: isNumber,
  typewriterSpeed: isNumber,
  staggerLines: isBoolean,
  lineRevealInterval: isNumber,
  spacerHeight: isNumber,
  dividerThickness: isNumber,
  dividerWidth: isNumber,
  dividerOpacity: isNumber,
  dividerStyle: oneOf(DIVIDER_STYLES),
  dividerColor: isString,
  letterSpacing: isNumber,
  lineHeight: isNumber,
  animationType: oneOf(ANIMATION_TYPES),
  animationDuration: isNumber,
  animSlideDistance: isNumber,
  animBlurAmount: isNumber,
  animZoomFrom: isNumber,
  animZoomTo: isNumber,
  imageSrc: isDataUrl,
  imageWidth: isNumber,
  overlayX: isNumber,
  overlayY: isNumber,
  overlayDuration: isNumber,
  overlayFade: isNumber,
  overlayLayer: oneOf(["front", "back"]),
  noWrap: isBoolean,
  textBoxWidth: isNumber,
}

function sanitizeRun(run: RichRun): RichRun {
  if (!run.style) return run
  const raw = run.style as Dict
  const style: RichStyle = {}
  if (isString(raw.fontFamily)) style.fontFamily = raw.fontFamily
  if (isNumber(raw.fontSize) && raw.fontSize > 0) style.fontSize = raw.fontSize
  if (raw.bold === true) style.bold = true
  if (raw.italic === true) style.italic = true
  if (isString(raw.color)) style.color = raw.color
  return Object.keys(style).length > 0 ? { text: run.text, style } : { text: run.text }
}

function sanitizeRich(rich: Rich): Rich {
  return splitRunLines(rich.map((line) => line.map(sanitizeRun)))
}

// null when it is not an item at all.
function sanitizeItem(raw: unknown): CreditItem | null {
  if (!isPlainObject(raw)) return null
  if (!isString(raw.id) || !isString(raw.text) || !oneOf(ITEM_TYPES)(raw.type)) return null
  if (raw.rich !== undefined && !isValidRich(raw.rich)) return null
  const item: Dict = { id: raw.id, type: raw.type, text: raw.text }
  if (raw.rich !== undefined) {
    const rich = sanitizeRich(raw.rich as Rich)
    item.rich = rich
    item.text = richToPlain(rich)
  }
  for (const [key, check] of Object.entries(ITEM_CHECKS)) {
    if (raw[key] !== undefined && check(raw[key])) item[key] = raw[key]
  }
  return item as unknown as CreditItem
}

// Ids are React keys and the target of every edit: a repeated one gets a new one.
function uniqueIds<T extends { id: string }>(list: T[]): T[] {
  const seen = new Set<string>()
  return list.map((entry) => {
    const id = seen.has(entry.id) || entry.id === "" ? uuid() : entry.id
    seen.add(id)
    return id === entry.id ? entry : { ...entry, id }
  })
}

// null when the list, or any entry, is not made of items: with `drop`, the bad
// entries go and the rest is kept (saved state, where there is no file to fix).
export function sanitizeItems(raw: unknown, { drop = false } = {}): CreditItem[] | null {
  if (!Array.isArray(raw)) return null
  const items = raw.map(sanitizeItem)
  if (!drop && items.includes(null)) return null
  return uniqueIds(items.filter((i): i is CreditItem => i !== null))
}

function sanitizeFont(raw: unknown): FontItem | null {
  if (!isPlainObject(raw)) return null
  const { id, name, source, family } = raw
  if (!isString(id) || !isString(name) || name === "" || !isString(family)) return null
  if (source !== "google" && source !== "custom" && source !== "system") return null
  if (source === "custom" && !isDataUrl(raw.url)) return null
  // Uploaded fonts are declared by the app under this name, whatever was saved.
  const font: FontItem = { id, name, source, family: source === "custom" ? cssFamilyName(name) : family }
  if (source === "custom") font.url = raw.url as string
  if (isString(raw.category)) font.category = raw.category
  if (Array.isArray(raw.weights) && raw.weights.length > 0 && raw.weights.every((w) => isString(w) && /^\d{1,4}$/.test(w))) {
    font.weights = raw.weights as string[]
  }
  return font
}

// null when there is no list; entries that are not fonts go.
export function sanitizeFonts(raw: unknown): FontItem[] | null {
  if (!Array.isArray(raw)) return null
  return uniqueIds(raw.map(sanitizeFont).filter((f): f is FontItem => f !== null))
}

export function sanitizePresets(raw: unknown): UserPreset[] {
  if (!Array.isArray(raw)) return []
  return uniqueIds(
    raw.flatMap((p) =>
      isPlainObject(p) && isString(p.id) && isString(p.name) && isPlainObject(p.config)
        ? [{ id: p.id, name: p.name, config: sanitizeConfig(p.config), createdAt: isNumber(p.createdAt) ? p.createdAt : 0 }]
        : [],
    ),
  )
}

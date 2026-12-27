import { FontUsage, normalizeFamily, ParsedFontFace, parseFontFaces, selectFontFaces, splitFamilies } from "@/lib/credit/fontSubset"
import { buildFontFaceRule, buildGoogleFontUrl } from "@/lib/credit/fonts"
import type { FontItem } from "@/lib/credit/types"

// The fonts of one export, for every engine: `cssFor(stage)` gives, per frame,
// the @font-face rules that frame renders.
export interface FrameFonts {
  cssFor: (root: HTMLElement) => string
  // Names of the fonts the project uses that could not be embedded.
  missing: string[]
}

// Fetch the Google fonts in use and embed them as data URLs: a page font does
// not reach the captured image. `families` are the CSS values the project uses.
export async function prepareFrameFonts(fonts: FontItem[], families: Set<string>): Promise<FrameFonts> {
  const firstName = (family: string) => normalizeFamily(splitFamilies(family)[0] ?? "")
  const names = new Set([...families].map(firstName))
  const used = fonts.filter((f) => f.source !== "system" && names.has(firstName(f.family)))
  const google = [...new Map(used.filter((f) => f.source === "google").map((f) => [f.name, f])).values()]
  const missing: string[] = []
  const sheets = await Promise.all(
    google.map(async (font) => {
      try {
        return await embedStylesheet(buildGoogleFontUrl(font.name, font.weights))
      } catch (err) {
        console.warn(`[titulus] font not embedded: ${font.name}`, err)
        missing.push(font.name)
        return ""
      }
    }),
  )
  const faces = [
    ...parseFontFaces(sheets.join("\n")),
    ...used.filter((f) => f.source === "custom" && f.url).map(uploadedFace),
  ]
  const subset = memoFontSubset()
  return { missing, cssFor: (root) => subset(faces, root) }
}

async function fetchOk(url: string): Promise<Response> {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`${response.status} ${url}`)
  return response
}

// A Google Fonts stylesheet with its files inside. Throws if any is missing.
async function embedStylesheet(url: string): Promise<string> {
  const css = await (await fetchOk(url)).text()
  const files = [...new Set([...css.matchAll(/url\((https:\/\/fonts\.gstatic\.com\/[^)]+)\)/g)].map((m) => m[1]))]
  if (files.length === 0) throw new Error(`no font files in ${url}`)
  const embedded = new Map(
    await Promise.all(files.map(async (file) => [file, await toDataUrl(await (await fetchOk(file)).blob())] as const)),
  )
  return css.replace(/url\((https:\/\/fonts\.gstatic\.com\/[^)]+)\)/g, (_, file: string) => `url(${embedded.get(file)})`)
}

function toDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}

// An uploaded font is a single file, for every weight and style.
function uploadedFace(font: FontItem): ParsedFontFace {
  return {
    css: buildFontFaceRule(font.family, font.url as string),
    family: normalizeFamily(font.family),
    style: "normal",
    weightMin: 400,
    weightMax: 400,
    ranges: null,
  }
}

// Fonts and characters rendered in the stage right now. Read per frame because
// appearing mode mounts different items (and fonts) over time.
function collectFontUsage(root: HTMLElement): { usages: FontUsage[]; codepoints: Set<number> } {
  const faces = new Set<string>()
  const codepoints = new Set<number>()
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT)
  for (let node: Node | null = root; node; node = walker.nextNode()) {
    if (node.nodeType === Node.ELEMENT_NODE) {
      const cs = getComputedStyle(node as Element)
      for (const family of splitFamilies(cs.fontFamily)) faces.add(JSON.stringify([family, cs.fontWeight, cs.fontStyle]))
    } else {
      for (const ch of node.textContent ?? "") codepoints.add(ch.codePointAt(0)!)
    }
  }
  const usages = [...faces].map((key) => {
    const [family, weight, style] = JSON.parse(key) as string[]
    return { family, weight: Number(weight), style }
  })
  return { usages, codepoints }
}

// Rebuild the subset only when the rendered fonts or characters change, so
// consecutive frames reuse the same CSS string.
function memoFontSubset() {
  let lastKey = ""
  let lastCSS = ""
  return (faces: ParsedFontFace[], root: HTMLElement): string => {
    const { usages, codepoints } = collectFontUsage(root)
    const key =
      usages.map((u) => `${u.family}|${u.weight}|${u.style}`).sort().join(";") +
      "#" +
      [...codepoints].sort((a, b) => a - b).join(",")
    if (key !== lastKey) {
      lastKey = key
      lastCSS = selectFontFaces(faces, usages, codepoints)
    }
    return lastCSS
  }
}

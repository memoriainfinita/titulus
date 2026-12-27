"use client"

import * as React from "react"
import { Plus, Trash2, Upload, Search, Type } from "lucide-react"
import { useCreditStore } from "@/lib/credit/store"
import { useShallow } from "zustand/react/shallow"
import {
  FONT_FACE_ID,
  GOOGLE_FONTS,
  SYSTEM_FONTS,
  buildCatalogSampleUrl,
  buildFontFaceRule,
  buildGoogleFontFamily,
  buildGoogleFontUrl,
  buildSystemFontFamily,
  cssFamilyName,
  findFont,
} from "@/lib/credit/fonts"
import { useMessages } from "@/lib/i18n"
import { FontItem } from "@/lib/credit/types"
import { fontInUseByItems } from "@/lib/credit/rich"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Badge } from "@/components/ui/badge"
import { toast } from "sonner"
import { v4 as uuid } from "uuid"

export function FontManager() {
  const m = useMessages()
  const { fonts, addFont, removeFont, updateFont, config, updateConfig, items } = useCreditStore(
    useShallow((s) => ({ fonts: s.fonts, addFont: s.addFont, removeFont: s.removeFont, updateFont: s.updateFont, config: s.config, updateConfig: s.updateConfig, items: s.items })),
  )
  const [open, setOpen] = React.useState(false)
  const [search, setSearch] = React.useState("")

  const [tab, setTab] = React.useState("mine")
  const fileInputRef = React.useRef<HTMLInputElement>(null)
  useCatalogSamples(open && tab === "google")

  const filteredGoogleFonts = React.useMemo(() => {
    const q = search.toLowerCase().trim()
    if (!q) return GOOGLE_FONTS
    return GOOGLE_FONTS.filter(
      (f) =>
        f.family.toLowerCase().includes(q) ||
        f.category.toLowerCase().includes(q),
    )
  }, [search])

  // FontLoader loads whatever is in the list.
  const add = (font: Omit<FontItem, "id">) => {
    addFont({ id: uuid(), ...font })
    toast.success(m.fontAdded(font.name))
  }

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files || files.length === 0) return
    for (const file of Array.from(files)) {
      if (!/\.(ttf|otf|woff|woff2)$/i.test(file.name)) {
        toast.error(m.fontUnsupported(file.name))
        continue
      }
      const name = file.name.replace(/\.(ttf|otf|woff|woff2)$/i, "")
      let url: string
      try {
        // The browser's own check that it is a font, before it goes into the project.
        await new FontFace("titulus-check", await file.arrayBuffer()).load()
        url = await readAsDataUrl(file)
      } catch {
        toast.error(m.fontUnreadable(file.name))
        continue
      }
      // The same name again replaces the file: two fonts cannot share it.
      const existing = findFont(useCreditStore.getState().fonts, "custom", name)
      if (existing) {
        updateFont(existing.id, { url })
        toast.success(m.fontReplaced(name))
      } else {
        addFont({ id: uuid(), name, source: "custom", family: cssFamilyName(name), url })
        toast.success(m.fontUploaded(name))
      }
    }
    if (fileInputRef.current) fileInputRef.current.value = ""
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <Type className="h-4 w-4 mr-2" />
          {m.manageFonts}
        </Button>
      </DialogTrigger>
      <DialogContent
        className="sm:max-w-3xl max-h-[85vh]"
        aria-describedby={undefined}
      >
        <DialogHeader>
          <DialogTitle>{m.fontManagement}</DialogTitle>
        </DialogHeader>
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="mine">{m.myFonts(fonts.length)}</TabsTrigger>
            <TabsTrigger value="google">Google Fonts</TabsTrigger>
            <TabsTrigger value="system">{m.systemFonts}</TabsTrigger>
            <TabsTrigger value="upload">{m.uploadFontTab}</TabsTrigger>
          </TabsList>

          {/* My fonts */}
          <TabsContent value="mine">
            <ScrollArea className="h-[55vh] pr-4">
              <div className="space-y-2">
                {fonts.length === 0 && (
                  <p className="text-sm text-muted-foreground text-center py-8">
                    {m.noFonts}
                  </p>
                )}
                {fonts.map((font) => (
                  <div
                    key={font.id}
                    className="flex items-center justify-between gap-3 p-3 rounded-md border bg-card hover:bg-accent/50 transition-colors"
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-medium truncate">{font.name}</span>
                        <Badge variant="secondary" className="text-xs">
                          {m[`source_${font.source}`]}
                        </Badge>
                        {font.category && (
                          <Badge variant="outline" className="text-xs">
                            {font.category}
                          </Badge>
                        )}
                      </div>
                      <p
                        className="text-base truncate"
                        style={{ fontFamily: font.family }}
                      >
                        {font.name} — ABCDEFG abcdefg 1234567890
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Button
                        size="sm"
                        variant={config.fontFamily === font.family ? "default" : "outline"}
                        aria-pressed={config.fontFamily === font.family}
                        aria-label={`${config.fontFamily === font.family ? m.fontActive : m.fontUse}: ${font.name}`}
                        onClick={() => {
                          updateConfig({ fontFamily: font.family })
                          toast.success(m.fontNowActive(font.name))
                        }}
                      >
                        {config.fontFamily === font.family ? m.fontActive : m.fontUse}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label={m.removeFont(font.name)}
                        title={m.removeFont(font.name)}
                        onClick={() => {
                          // A repeated entry can go: the other one keeps the font.
                          const repeated = fonts.some((f) => f !== font && f.family === font.family)
                          if (!repeated && config.fontFamily === font.family) {
                            toast.error(m.fontIsActive)
                            return
                          }
                          if (!repeated && fontInUseByItems(items, font.family)) {
                            toast.error(m.fontInUse)
                            return
                          }
                          removeFont(font.id)
                          toast.success(m.fontRemoved(font.name))
                        }}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>
          </TabsContent>

          {/* Google Fonts catalog */}
          <TabsContent value="google">
            <div className="space-y-3">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder={m.searchFont}
                  aria-label={m.searchFont}
                  data-own-undo
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-9"
                />
              </div>
              <ScrollArea className="h-[50vh] pr-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {filteredGoogleFonts.map((font) => {
                    const added = !!findFont(fonts, "google", font.family)
                    return (
                      <div
                        key={font.family}
                        className="flex items-center justify-between gap-2 p-3 rounded-md border bg-card"
                      >
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <span className="font-medium truncate text-sm">
                              {font.family}
                            </span>
                            <Badge variant="outline" className="text-xs">
                              {font.category}
                            </Badge>
                          </div>
                          <p
                            className="text-lg truncate"
                            style={{
                              fontFamily: `${cssFamilyName(SAMPLE_PREFIX + font.family)}, ${buildGoogleFontFamily(font.family, font.category)}`,
                            }}
                          >
                            {font.family}
                          </p>
                        </div>
                        <Button
                          size="sm"
                          variant={added ? "secondary" : "outline"}
                          disabled={added}
                          aria-label={added ? undefined : m.addFont(font.family)}
                          onClick={() =>
                            add({
                              name: font.family,
                              source: "google",
                              family: buildGoogleFontFamily(font.family, font.category),
                              category: font.category,
                              weights: font.weights,
                            })
                          }
                        >
                          {added ? (
                            m.added
                          ) : (
                            <>
                              <Plus className="h-4 w-4 mr-1" />
                              {m.add}
                            </>
                          )}
                        </Button>
                      </div>
                    )
                  })}
                </div>
              </ScrollArea>
            </div>
          </TabsContent>

          {/* System fonts */}
          <TabsContent value="system">
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">
                {m.systemFontsHint}
              </p>
              <ScrollArea className="h-[50vh] pr-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {SYSTEM_FONTS.map((font) => {
                    const family = buildSystemFontFamily(font.family)
                    const added = !!findFont(fonts, "system", font.family)
                    return (
                      <div
                        key={font.family}
                        className="flex items-center justify-between gap-2 p-3 rounded-md border bg-card"
                      >
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <span className="font-medium truncate text-sm">
                              {font.family}
                            </span>
                            <Badge variant="outline" className="text-xs">
                              {font.category}
                            </Badge>
                          </div>
                          <p className="text-lg truncate" style={{ fontFamily: family }}>
                            {font.family}
                          </p>
                        </div>
                        <Button
                          size="sm"
                          variant={added ? "secondary" : "outline"}
                          disabled={added}
                          aria-label={added ? undefined : m.addFont(font.family)}
                          onClick={() => add({ name: font.family, source: "system", family, category: "system", weights: font.weights })}
                        >
                          {added ? (
                            m.added
                          ) : (
                            <>
                              <Plus className="h-4 w-4 mr-1" />
                              {m.add}
                            </>
                          )}
                        </Button>
                      </div>
                    )
                  })}
                </div>
              </ScrollArea>
            </div>
          </TabsContent>

          {/* Upload custom font */}
          <TabsContent value="upload">
            <div className="space-y-4 py-4">
              <div className="border-2 border-dashed rounded-lg p-8 text-center">
                <Upload className="h-10 w-10 mx-auto mb-3 text-muted-foreground" />
                <p className="font-medium mb-1">{m.uploadFont}</p>
                <p className="text-sm text-muted-foreground mb-4">
                  {m.uploadFontFormats}
                </p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".ttf,.otf,.woff,.woff2"
                  multiple
                  aria-label={m.chooseFile}
                  onChange={handleFileUpload}
                  className="hidden"
                />
                <Button onClick={() => fileInputRef.current?.click()}>
                  <Upload className="h-4 w-4 mr-2" />
                  {m.chooseFile}
                </Button>
              </div>
              <div className="text-sm text-muted-foreground space-y-2">
                <p className="font-medium text-foreground">{m.notes}</p>
                <ul className="list-disc list-inside space-y-1 ml-2">
                  <li>{m.fontNote1}</li>
                  <li>{m.fontNote2}</li>
                  <li>{m.fontNote3}</li>
                </ul>
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  )
}

// Samples of the catalog: each font with only the letters of its own name, under
// a name of its own so it never stands in for the whole font. Asked for once,
// the first time the catalog is seen.
const SAMPLE_PREFIX = "titulus-sample-"
const SAMPLES_ID = "titulus-catalog-samples"

function useCatalogSamples(wanted: boolean) {
  React.useEffect(() => {
    if (!wanted || document.getElementById(SAMPLES_ID)) return
    const style = document.createElement("style")
    style.id = SAMPLES_ID
    document.head.appendChild(style)
    fetch(buildCatalogSampleUrl())
      .then((r) => (r.ok ? r.text() : Promise.reject(new Error(String(r.status)))))
      .then((css) => { style.textContent = css.replace(/font-family:\s*'/g, `$&${SAMPLE_PREFIX}`) })
      .catch(() => style.remove()) // the names show in the fallback font; asked again next time
  }, [wanted])
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
}

// Loads every font of the project's list into the page.
export function FontLoader() {
  const fonts = useCreditStore((s) => s.fonts)
  React.useEffect(() => {
    const links = new Set(
      Array.from(document.querySelectorAll<HTMLLinkElement>("link[rel='stylesheet']")).map((l) => l.href),
    )
    for (const f of fonts) {
      if (f.source !== "google") continue
      // f.name is the plain family name; f.family is the CSS value
      // ("'Inter', sans-serif") and produces a malformed Google Fonts URL.
      const url = buildGoogleFontUrl(f.name, f.weights || ["400", "700"])
      if (links.has(url)) continue
      const link = document.createElement("link")
      link.rel = "stylesheet"
      link.href = url
      document.head.appendChild(link)
      links.add(url)
    }
    // The @font-face of an uploaded font lives only in the page: made again on
    // every load, and kept to what the list says (a replaced file, a removed font).
    const uploaded = new Map(fonts.filter((f) => f.source === "custom" && f.url).map((f) => [FONT_FACE_ID + f.id, f]))
    for (const el of document.querySelectorAll(`style[id^="${FONT_FACE_ID}"]`)) {
      if (!uploaded.has(el.id)) el.remove()
    }
    for (const [id, f] of uploaded) {
      const rule = buildFontFaceRule(f.family, f.url as string)
      let el = document.getElementById(id)
      if (el?.textContent === rule) continue
      if (!el) {
        el = document.createElement("style")
        el.id = id
        document.head.appendChild(el)
      }
      el.textContent = rule
    }
  }, [fonts])
  return null
}

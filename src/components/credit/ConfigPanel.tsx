"use client"

import * as React from "react"
import {
  Type,
  Palette,
  Layout,
  Sparkles,
  Settings2,
  RotateCcw,
  Gauge,
  Wand2,
  AlignLeft,
  AlignCenter,
  AlignRight,
  ArrowUp,
  ArrowDown,
  Bookmark,
  X,
  Minus,
  Image as ImageIcon,
  Monitor,
} from "lucide-react"
import { useCreditStore } from "@/lib/credit/store"
import { useShallow } from "zustand/react/shallow"
import { CreditConfig, ANIMATION_TYPES, AnimationType, CreditMode, Alignment, DividerStyle, BackgroundImageFit } from "@/lib/credit/types"
import { PRESET_IDS } from "@/lib/credit/presets"
import { useMessages } from "@/lib/i18n"
import { downscaleImageFile } from "@/lib/credit/downscaleImage"
import { aspectRatioLabel, clampStageDimension, MAX_STAGE_DIMENSION, MIN_STAGE_DIMENSION } from "@/lib/credit/stage"
import { toast } from "sonner"
import { FontManager } from "./FontManager"
import { ItemInspector } from "./ItemInspector"
import { ColorInput } from "./ColorField"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Field } from "@/components/ui/field"
import { Label } from "@/components/ui/label"
import { Slider } from "@/components/ui/slider"
import { Switch } from "@/components/ui/switch"
import { Separator } from "@/components/ui/separator"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@/components/ui/toggle-group"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { cn } from "@/lib/utils"

// Section wrapper with a title and icon
function Section({
  title,
  icon: Icon,
  children,
  defaultOpen = true,
}: {
  title: string
  icon: React.ComponentType<{ className?: string }>
  children: React.ReactNode
  defaultOpen?: boolean
}) {
  const [open, setOpen] = React.useState(defaultOpen)
  return (
    <div className="border-b">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between p-3 hover:bg-accent/40 transition-colors"
      >
        <div className="flex items-center gap-2">
          <Icon className="h-4 w-4 text-muted-foreground" />
          <span className="text-sm font-medium">{title}</span>
        </div>
        <span aria-hidden className="text-xs text-muted-foreground">{open ? "−" : "+"}</span>
      </button>
      {open && <div className="px-3 pb-3 space-y-3">{children}</div>}
    </div>
  )
}

function SwitchRow({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  const id = React.useId()
  return (
    <div className="flex items-center justify-between">
      <Label htmlFor={id} className="text-xs">{label}</Label>
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
    </div>
  )
}

function BackgroundImageControls({
  config,
  updateConfig,
}: {
  config: CreditConfig
  updateConfig: (patch: Partial<CreditConfig>) => void
}) {
  const m = useMessages()
  const inputRef = React.useRef<HTMLInputElement>(null)
  return (
    <div className="space-y-3">
      <div className="text-xs font-medium">{m.backgroundImage}</div>
      {config.backgroundImage && (
        <div className="flex items-center gap-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={config.backgroundImage} alt="" className="h-12 w-auto max-w-[120px] rounded border object-cover" />
          <Button size="sm" variant="ghost" className="h-7 px-2 text-[10px] text-destructive"
            onClick={() => updateConfig({ backgroundImage: "" })}>
            {m.remove}
          </Button>
        </div>
      )}
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        aria-label={m.uploadImage}
        className="hidden"
        onChange={async (e) => {
          const file = e.target.files?.[0]
          e.target.value = ""
          if (!file) return
          try {
            updateConfig({ backgroundImage: await downscaleImageFile(file) })
          } catch {
            toast.error(m.imageReadFailed)
          }
        }}
      />
      <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => inputRef.current?.click()}>
        {config.backgroundImage ? m.changeImage : m.uploadImage}
      </Button>
      {config.backgroundImage && (
        <>
          <Field label={m.fit}>
            <Select
              value={config.backgroundImageFit}
              onValueChange={(v) => updateConfig({ backgroundImageFit: v as BackgroundImageFit })}
            >
              <SelectTrigger className="h-8 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="cover">{m.fitCover}</SelectItem>
                <SelectItem value="contain">{m.fitContain}</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <Field label={m.dim} hint={`${Math.round(config.backgroundImageDim * 100)}%`}>
            <Slider
              value={[config.backgroundImageDim]}
              onValueChange={(v) => updateConfig({ backgroundImageDim: v[0] })}
              min={0}
              max={1}
              step={0.05}
            />
          </Field>
        </>
      )}
    </div>
  )
}

// Draft while typing; the value is applied on blur or Enter so intermediate digits don't resize the stage.
function StageDimensionInput({ label, value, onCommit }: { label: string; value: number; onCommit: (n: number) => void }) {
  const [draft, setDraft] = React.useState(String(value))
  // eslint-disable-next-line react-hooks/set-state-in-effect -- keep the draft in sync with outside changes (preset, import)
  React.useEffect(() => { setDraft(String(value)) }, [value])
  const commit = () => {
    const n = clampStageDimension(draft.trim() === "" ? NaN : Number(draft), value)
    setDraft(String(n))
    if (n !== value) onCommit(n)
  }
  return (
    <Input
      type="number"
      aria-label={label}
      title={label}
      min={MIN_STAGE_DIMENSION}
      max={MAX_STAGE_DIMENSION}
      step={2}
      value={draft}
      data-own-undo
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => { if (e.key === "Enter") commit() }}
      className="h-8 text-xs font-mono"
    />
  )
}

const STAGE_RATIOS: { value: Exclude<CreditConfig["stageRatio"], "custom">; w: number; h: number }[] = [
  { value: "16:9", w: 1280, h: 720 },
  { value: "21:9", w: 1280, h: 549 },
  { value: "4:3", w: 1280, h: 960 },
  { value: "9:16", w: 405, h: 720 },
  { value: "1:1", w: 720, h: 720 },
]

export function InspectorPanel() {
  const m = useMessages()
  const { selectedItemId, items, resetConfig } = useCreditStore(
    useShallow((s) => ({ selectedItemId: s.selectedItemId, items: s.items, resetConfig: s.resetConfig })),
  )
  const item = selectedItemId ? items.find((i) => i.id === selectedItemId) : undefined
  const [showGlobal, setShowGlobal] = React.useState(false)

  // Al cambiar de item, volver a la vista de item.
  // eslint-disable-next-line react-hooks/set-state-in-effect -- reset intencional al cambiar la selección; patrón verificado
  React.useEffect(() => { setShowGlobal(false) }, [selectedItemId])

  const viewingItem = item && !showGlobal
  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between gap-2 p-3 border-b">
        <h3 className="font-semibold text-sm flex items-center gap-2 min-w-0">
          <Settings2 className="h-4 w-4 shrink-0" />
          <span className="truncate">
            {viewingItem ? m[`type_${item.type}`] : m.configuration}
          </span>
        </h3>
        <div className="flex items-center gap-1 shrink-0">
          <ToggleGroup
            type="single"
            aria-label={m.configScope}
            value={viewingItem ? "item" : "global"}
            onValueChange={(v) => {
              if (v === "global") setShowGlobal(true)
              else if (v === "item" && item) setShowGlobal(false)
            }}
            className="border rounded-md"
          >
            <ToggleGroupItem value="item" disabled={!item} className="h-7 px-2 text-xs">
              {m.scopeItem}
            </ToggleGroupItem>
            <ToggleGroupItem value="global" className="h-7 px-2 text-xs">
              {m.scopeGlobal}
            </ToggleGroupItem>
          </ToggleGroup>
          {!viewingItem && (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button size="sm" variant="ghost" className="h-7 w-7 p-0" title={m.resetConfig} aria-label={m.resetConfig}>
                  <RotateCcw className="h-3.5 w-3.5" />
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>{m.resetConfigTitle}</AlertDialogTitle>
                  <AlertDialogDescription>
                    {m.resetConfigText}
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>{m.cancel}</AlertDialogCancel>
                  <AlertDialogAction onClick={() => resetConfig()}>{m.reset}</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
        </div>
      </div>
      {viewingItem ? (
        <ScrollArea className="flex-1 min-h-0">
          <div className="p-3"><ItemInspector item={item} /></div>
        </ScrollArea>
      ) : (
        <GlobalConfig />
      )}
    </div>
  )
}

function GlobalConfig() {
  const m = useMessages()
  const { config, updateConfig, fonts } = useCreditStore(
    useShallow((s) => ({ config: s.config, updateConfig: s.updateConfig, fonts: s.fonts })),
  )

  return (
      <ScrollArea className="flex-1 min-h-0">
        <div>
          {/* STAGE */}
          <Section title={m.secStage} icon={Monitor}>
            <Field label={m.stageFormat}>
              <Select
                value={config.stageRatio}
                onValueChange={(v) => {
                  if (v === "custom") return updateConfig({ stageRatio: "custom" })
                  const ratio = STAGE_RATIOS.find((r) => r.value === v)
                  if (ratio) updateConfig({ stageRatio: v as CreditConfig["stageRatio"], stageWidth: ratio.w, stageHeight: ratio.h })
                }}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {STAGE_RATIOS.map((r) => (
                    <SelectItem key={r.value} value={r.value}>
                      {m[`ratio_${r.value}`]}
                    </SelectItem>
                  ))}
                  <SelectItem value="custom">{m.ratio_custom}</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            {config.stageRatio === "custom" && (
              <Field label={m.stageSize} hint={m.proportion(aspectRatioLabel(config.stageWidth, config.stageHeight))}>
                <div className="flex items-center gap-2">
                  <StageDimensionInput
                    label={m.width}
                    value={config.stageWidth}
                    onCommit={(n) => updateConfig({ stageWidth: n })}
                  />
                  <X className="h-3 w-3 shrink-0 text-muted-foreground" />
                  <StageDimensionInput
                    label={m.height}
                    value={config.stageHeight}
                    onCommit={(n) => updateConfig({ stageHeight: n })}
                  />
                </div>
                <p className="text-[10px] text-muted-foreground">
                  {m.stageSizeHint(MIN_STAGE_DIMENSION, MAX_STAGE_DIMENSION)}
                </p>
              </Field>
            )}
          </Section>

          {/* MODE */}
          <Section title={m.secMode} icon={Sparkles}>
            <Field label={m.presentation}>
              <div className="grid grid-cols-2 gap-2">
                <button
                  className={cn(
                    "p-3 rounded-md border-2 text-left transition-colors",
                    config.mode === "scroll"
                      ? "border-primary bg-primary/5"
                      : "border-border hover:bg-accent/40",
                  )}
                  aria-pressed={config.mode === "scroll"}
                  onClick={() => updateConfig({ mode: "scroll" as CreditMode })}
                >
                  <ArrowUp className="h-4 w-4 mb-1" />
                  <div className="text-sm font-medium">{m.modeScroll}</div>
                  <div className="text-xs text-muted-foreground">{m.modeScrollHint}</div>
                </button>
                <button
                  className={cn(
                    "p-3 rounded-md border-2 text-left transition-colors",
                    config.mode === "appearing"
                      ? "border-primary bg-primary/5"
                      : "border-border hover:bg-accent/40",
                  )}
                  aria-pressed={config.mode === "appearing"}
                  onClick={() => updateConfig({ mode: "appearing" as CreditMode })}
                >
                  <Type className="h-4 w-4 mb-1" />
                  <div className="text-sm font-medium">{m.modeAppearing}</div>
                  <div className="text-xs text-muted-foreground">{m.modeAppearingHint}</div>
                </button>
              </div>
            </Field>
          </Section>

          {/* TYPOGRAPHY */}
          <Section title={m.secTypography} icon={Type}>
            <Field label={m.activeFont}>
              <div className="flex items-center gap-2">
                <Select
                  value={config.fontFamily}
                  onValueChange={(v) => updateConfig({ fontFamily: v })}
                >
                  <SelectTrigger className="flex-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {fonts.map((f) => (
                      <SelectItem key={f.id} value={f.family}>
                        <span style={{ fontFamily: f.family }}>{f.name}</span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FontManager />
              </div>
            </Field>
            <Field label={m.baseWeight} hint={`${config.fontWeight}`}>
              <Slider
                value={[config.fontWeight]}
                onValueChange={(v) => updateConfig({ fontWeight: v[0] })}
                min={100}
                max={900}
                step={100}
              />
            </Field>
            <Separator />
            <Field label={m.baseSize} hint={`${config.fontSize}px`}>
              <Slider
                value={[config.fontSize]}
                onValueChange={(v) => updateConfig({ fontSize: v[0] })}
                min={10}
                max={200}
                step={1}
              />
            </Field>
            <Separator />
            <Field label={m.letterSpacing} hint={`${config.letterSpacing}px`}>
              <Slider
                value={[config.letterSpacing]}
                onValueChange={(v) => updateConfig({ letterSpacing: v[0] })}
                min={-5}
                max={20}
                step={0.5}
              />
            </Field>
            <Field label={m.lineHeight} hint={`${config.lineHeight.toFixed(2)}`}>
              <Slider
                value={[config.lineHeight * 100]}
                onValueChange={(v) => updateConfig({ lineHeight: v[0] / 100 })}
                min={80}
                max={300}
                step={5}
              />
            </Field>
            <Separator />
            <SwitchRow label={m.noWrap} checked={config.noWrap} onChange={(v) => updateConfig({ noWrap: v })} />
            <Field label={m.textBoxWidth} hint={`${config.textBoxWidth}%`}>
              <Slider
                value={[config.textBoxWidth]}
                onValueChange={(v) => updateConfig({ textBoxWidth: v[0] })}
                min={10}
                max={100}
                step={1}
              />
            </Field>
          </Section>

          {/* COLORS */}
          <Section title={m.secColors} icon={Palette}>
            <Field label={m.textColor}>
              <ColorInput
                value={config.textColor}
                onChange={(v) => updateConfig({ textColor: v })}
              />
            </Field>
            <Separator />
            <SwitchRow label={m.useGradient} checked={config.useGradient} onChange={(v) => updateConfig({ useGradient: v })} />
            {config.useGradient ? (
              <>
                <Field label={m.gradientFrom}>
                  <ColorInput
                    value={config.gradientFrom}
                    onChange={(v) => updateConfig({ gradientFrom: v })}
                  />
                </Field>
                <Field label={m.gradientTo}>
                  <ColorInput
                    value={config.gradientTo}
                    onChange={(v) => updateConfig({ gradientTo: v })}
                  />
                </Field>
                <Field label={m.gradientAngle} hint={`${config.gradientAngle}°`}>
                  <Slider
                    value={[config.gradientAngle]}
                    onValueChange={(v) => updateConfig({ gradientAngle: v[0] })}
                    min={0}
                    max={360}
                    step={5}
                  />
                </Field>
              </>
            ) : (
              <Field label={m.backgroundColor}>
                <ColorInput
                  value={config.backgroundColor}
                  onChange={(v) => updateConfig({ backgroundColor: v })}
                />
              </Field>
            )}
            <Separator />
            <BackgroundImageControls config={config} updateConfig={updateConfig} />
          </Section>

          {/* EFFECTS */}
          <Section title={m.secEffects} icon={Wand2}>
            <SwitchRow label={m.textShadow} checked={config.useTextShadow} onChange={(v) => updateConfig({ useTextShadow: v })} />
            {config.useTextShadow && (
              <>
                <Field label={m.shadowColor}>
                  <ColorInput
                    value={config.textShadowColor}
                    onChange={(v) => updateConfig({ textShadowColor: v })}
                  />
                </Field>
                <div className="grid grid-cols-3 gap-2">
                  <Field label={m.shadowX} hint={`${config.textShadowX}px`}>
                    <Slider
                      value={[config.textShadowX]}
                      onValueChange={(v) => updateConfig({ textShadowX: v[0] })}
                      min={-20}
                      max={20}
                      step={1}
                    />
                  </Field>
                  <Field label={m.shadowY} hint={`${config.textShadowY}px`}>
                    <Slider
                      value={[config.textShadowY]}
                      onValueChange={(v) => updateConfig({ textShadowY: v[0] })}
                      min={-20}
                      max={20}
                      step={1}
                    />
                  </Field>
                  <Field label={m.shadowBlur} hint={`${config.textShadowBlur}px`}>
                    <Slider
                      value={[config.textShadowBlur]}
                      onValueChange={(v) => updateConfig({ textShadowBlur: v[0] })}
                      min={0}
                      max={40}
                      step={1}
                    />
                  </Field>
                </div>
                <Field label={m.shadowOpacity} hint={`${Math.round(config.textShadowOpacity * 100)}%`}>
                  <Slider
                    value={[config.textShadowOpacity]}
                    onValueChange={(v) => updateConfig({ textShadowOpacity: v[0] })}
                    min={0}
                    max={1}
                    step={0.05}
                  />
                </Field>
              </>
            )}
            <Separator />
            <SwitchRow label={m.vignette} checked={config.vignetteEnabled} onChange={(v) => updateConfig({ vignetteEnabled: v })} />
            {config.vignetteEnabled && (
              <Field label={m.vignetteHeight} hint={`${config.vignetteHeight}%`}>
                <Slider
                  value={[config.vignetteHeight]}
                  onValueChange={(v) => updateConfig({ vignetteHeight: v[0] })}
                  min={0}
                  max={50}
                  step={1}
                />
              </Field>
            )}
            <Separator />
            <Field label={m.textBlur} hint={`${config.textBlur}px`}>
              <Slider
                value={[config.textBlur]}
                onValueChange={(v) => updateConfig({ textBlur: v[0] })}
                min={0}
                max={20}
                step={0.5}
              />
            </Field>
          </Section>

          {/* LAYOUT */}
          <Section title={m.secLayout} icon={Layout}>
            <Field label={m.globalAlignment}>
              <ToggleGroup
                type="single"
                value={config.alignment}
                onValueChange={(v) => v && updateConfig({ alignment: v as Alignment })}
                className="justify-start"
              >
                <ToggleGroupItem value="left" aria-label={m.left}>
                  <AlignLeft className="h-4 w-4" />
                </ToggleGroupItem>
                <ToggleGroupItem value="center" aria-label={m.center}>
                  <AlignCenter className="h-4 w-4" />
                </ToggleGroupItem>
                <ToggleGroupItem value="right" aria-label={m.right}>
                  <AlignRight className="h-4 w-4" />
                </ToggleGroupItem>
              </ToggleGroup>
            </Field>
            <Field label={m.itemSpacing} hint={`${config.itemSpacing}px`}>
              <Slider
                value={[config.itemSpacing]}
                onValueChange={(v) => updateConfig({ itemSpacing: v[0] })}
                min={0}
                max={200}
                step={2}
              />
            </Field>
            <Field label={m.paddingX} hint={`${config.paddingX}px`}>
              <Slider
                value={[config.paddingX]}
                onValueChange={(v) => updateConfig({ paddingX: v[0] })}
                min={0}
                max={400}
                step={5}
              />
            </Field>
          </Section>

          {/* SEPARATORS */}
          <Section title={m.secSeparators} icon={Minus}>
            <Field label={m.spacerHeight} hint={`${config.spacerHeight}px`}>
              <Slider
                value={[config.spacerHeight]}
                onValueChange={(v) => updateConfig({ spacerHeight: v[0] })}
                min={0}
                max={300}
                step={2}
              />
            </Field>
            <Field label={m.dividerThickness} hint={`${config.dividerThickness}px`}>
              <Slider
                value={[config.dividerThickness]}
                onValueChange={(v) => updateConfig({ dividerThickness: v[0] })}
                min={0}
                max={20}
                step={1}
              />
            </Field>
            <Field label={m.dividerWidth} hint={`${config.dividerWidth}%`}>
              <Slider
                value={[config.dividerWidth]}
                onValueChange={(v) => updateConfig({ dividerWidth: v[0] })}
                min={0}
                max={100}
                step={1}
              />
            </Field>
            <Field label={m.dividerOpacity} hint={`${config.dividerOpacity.toFixed(2)}`}>
              <Slider
                value={[config.dividerOpacity * 100]}
                onValueChange={(v) => updateConfig({ dividerOpacity: v[0] / 100 })}
                min={0}
                max={100}
                step={5}
              />
            </Field>
            <Field label={m.dividerStyle}>
              <Select
                value={config.dividerStyle}
                onValueChange={(v) => updateConfig({ dividerStyle: v as DividerStyle })}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="solid">{m.solid}</SelectItem>
                  <SelectItem value="dashed">{m.dashed}</SelectItem>
                  <SelectItem value="dotted">{m.dotted}</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <SwitchRow label={m.dividerInherit} checked={config.dividerColor.trim() === ""} onChange={(on) =>
                  updateConfig({ dividerColor: on ? "" : (config.textColor || "#ffffff") })
                } />
            {config.dividerColor.trim() !== "" && (
              <Field label={m.dividerColor}>
                <ColorInput
                  value={config.dividerColor}
                  onChange={(v) => updateConfig({ dividerColor: v })}
                />
              </Field>
            )}
          </Section>

          {/* IMAGES */}
          <Section title={m.secImages} icon={ImageIcon}>
            <Field label={m.logoWidth} hint={`${config.imageWidth}%`}>
              <Slider
                value={[config.imageWidth]}
                onValueChange={(v) => updateConfig({ imageWidth: v[0] })}
                min={0}
                max={100}
                step={1}
              />
            </Field>
          </Section>

          {/* MODE-SPECIFIC */}
          {config.mode === "scroll" ? (
            <Section title={m.secScroll} icon={Gauge}>
              <Field label={m.speed} hint={`${config.scrollSpeed} px/s`}>
                <Slider
                  value={[config.scrollSpeed]}
                  onValueChange={(v) => updateConfig({ scrollSpeed: v[0] })}
                  min={10}
                  max={300}
                  step={5}
                />
              </Field>
              <Field label={m.direction}>
                <ToggleGroup
                  type="single"
                  value={config.scrollDirection}
                  onValueChange={(v) => v && updateConfig({ scrollDirection: v as "up" | "down" })}
                  className="justify-start"
                >
                  <ToggleGroupItem value="up">
                    <ArrowUp className="h-4 w-4 mr-1" /> {m.up}
                  </ToggleGroupItem>
                  <ToggleGroupItem value="down">
                    <ArrowDown className="h-4 w-4 mr-1" /> {m.down}
                  </ToggleGroupItem>
                </ToggleGroup>
              </Field>
              <Field label={m.endPause} hint={`${config.endPause}s`}>
                <Slider
                  value={[config.endPause]}
                  onValueChange={(v) => updateConfig({ endPause: v[0] })}
                  min={0}
                  max={20}
                  step={0.5}
                />
              </Field>
              <div className="text-xs text-muted-foreground bg-muted/40 p-2 rounded">
                {m.scrollDurationHint}
              </div>
            </Section>
          ) : (
            <Section title={m.secAppearing} icon={Sparkles}>
              <Field label={m.animationType}>
                <Select
                  value={config.animationType}
                  onValueChange={(v) => updateConfig({ animationType: v as AnimationType })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ANIMATION_TYPES.map((a) => (
                      <SelectItem key={a} value={a}>
                        {m[`anim_${a}`]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label={m.animationDuration} hint={`${config.animationDuration}s`}>
                <Slider
                  value={[config.animationDuration]}
                  onValueChange={(v) => updateConfig({ animationDuration: v[0] })}
                  min={0.2}
                  max={5}
                  step={0.1}
                />
              </Field>
              <Field label={m.pauseBetween} hint={`${config.pauseDuration}s`}>
                <Slider
                  value={[config.pauseDuration]}
                  onValueChange={(v) => updateConfig({ pauseDuration: v[0] })}
                  min={0}
                  max={10}
                  step={0.1}
                />
              </Field>
              {config.animationType.startsWith("slide") && (
                <Field label={m.slideDistance} hint={`${config.animSlideDistance}px`}>
                  <Slider
                    value={[config.animSlideDistance]}
                    onValueChange={(v) => updateConfig({ animSlideDistance: v[0] })}
                    min={10}
                    max={300}
                    step={5}
                  />
                </Field>
              )}
              {config.animationType === "blur" && (
                <Field label={m.blurAmount} hint={`${config.animBlurAmount}px`}>
                  <Slider
                    value={[config.animBlurAmount]}
                    onValueChange={(v) => updateConfig({ animBlurAmount: v[0] })}
                    min={0}
                    max={60}
                    step={1}
                  />
                </Field>
              )}
              {config.animationType === "zoom" && (
                <div className="grid grid-cols-2 gap-2">
                  <Field label={m.scaleFrom} hint={`${config.animZoomFrom}×`}>
                    <Slider
                      value={[config.animZoomFrom]}
                      onValueChange={(v) => updateConfig({ animZoomFrom: v[0] })}
                      min={0.1}
                      max={1}
                      step={0.05}
                    />
                  </Field>
                  <Field label={m.scaleTo} hint={`${config.animZoomTo}×`}>
                    <Slider
                      value={[config.animZoomTo]}
                      onValueChange={(v) => updateConfig({ animZoomTo: v[0] })}
                      min={1}
                      max={3}
                      step={0.05}
                    />
                  </Field>
                </div>
              )}
              {config.animationType === "typewriter" && (
                <Field label={m.typewriterSpeed} hint={`${config.typewriterSpeed}${m.msPerChar}`}>
                  <Slider
                    value={[config.typewriterSpeed]}
                    onValueChange={(v) => updateConfig({ typewriterSpeed: v[0] })}
                    min={10}
                    max={200}
                    step={5}
                  />
                </Field>
              )}
              {config.animationType !== "typewriter" && (
                <>
                  <SwitchRow label={m.revealLines} checked={config.staggerLines} onChange={(v) => updateConfig({ staggerLines: v })} />
                  {config.staggerLines && (
                    <Field label={m.revealInterval} hint={`${config.lineRevealInterval}${m.sPerLine}`}>
                      <Slider
                        value={[config.lineRevealInterval]}
                        onValueChange={(v) => updateConfig({ lineRevealInterval: v[0] })}
                        min={0.1}
                        max={3}
                        step={0.1}
                      />
                    </Field>
                  )}
                </>
              )}
            </Section>
          )}
        </div>
      </ScrollArea>
  )
}

// Quick presets the user can apply
export function PresetBar() {
  const m = useMessages()
  const { applyPreset, userPresets, saveUserPreset, deleteUserPreset, applyUserPreset } = useCreditStore(
    useShallow((s) => ({ applyPreset: s.applyPreset, userPresets: s.userPresets, saveUserPreset: s.saveUserPreset, deleteUserPreset: s.deleteUserPreset, applyUserPreset: s.applyUserPreset })),
  )
  const [saveOpen, setSaveOpen] = React.useState(false)
  const [name, setName] = React.useState("")
  const trimmed = name.trim()
  const nameTaken = userPresets.some((p) => p.name.toLowerCase() === trimmed.toLowerCase())
  const canSave = trimmed.length > 0 && !nameTaken
  const handleSave = () => {
    if (!canSave) return
    saveUserPreset(trimmed)
    setName("")
    setSaveOpen(false)
  }
  return (
    <div className="flex items-center gap-1.5">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button size="sm" variant="outline" className="h-7 text-xs gap-1">
            <Wand2 className="h-3.5 w-3.5" />
            {m.presets}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          {PRESET_IDS.map((id) => (
            <DropdownMenuItem key={id} onSelect={() => applyPreset(id)}>
              {m[`preset_${id}`]}
            </DropdownMenuItem>
          ))}
          <DropdownMenuSeparator />
          <div className="px-2 py-1 text-[10px] uppercase tracking-wide text-muted-foreground flex items-center gap-1">
            <Bookmark className="h-3 w-3" />
            {m.myPresets}
          </div>
          {userPresets.length === 0 ? (
            <div className="px-2 py-1.5 text-xs text-muted-foreground">{m.noPresets}</div>
          ) : (
            userPresets.map((p) => (
              <DropdownMenuItem
                key={p.id}
                onSelect={() => applyUserPreset(p.id)}
                // The button inside is not reachable from the menu's arrow keys.
                onKeyDown={(e) => { if (e.key === "Delete") deleteUserPreset(p.id) }}
                className="flex items-center justify-between gap-2"
              >
                <span className="truncate">{p.name}</span>
                <button
                  type="button"
                  aria-label={m.deletePreset(p.name)}
                  className="shrink-0 rounded p-0.5 hover:bg-destructive/20"
                  onClick={(e) => {
                    e.preventDefault()
                    e.stopPropagation()
                    deleteUserPreset(p.id)
                  }}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </DropdownMenuItem>
            ))
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onSelect={(e) => {
              e.preventDefault()
              setSaveOpen(true)
            }}
          >
            {m.saveCurrent}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog
        open={saveOpen}
        onOpenChange={(o) => {
          setSaveOpen(o)
          if (!o) setName("")
        }}
      >
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{m.savePreset}</DialogTitle>
            <DialogDescription>
              {m.savePresetText}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1">
            <Input
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={m.presetName}
              aria-label={m.presetName}
              data-own-undo
              onKeyDown={(e) => {
                if (e.key === "Enter") handleSave()
              }}
            />
            {nameTaken && (
              <p className="text-xs text-destructive">{m.presetNameTaken}</p>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setSaveOpen(false)}>
              {m.cancel}
            </Button>
            <Button size="sm" onClick={handleSave} disabled={!canSave}>
              {m.save}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

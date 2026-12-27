"use client"

import * as React from "react"
import {
  AlignLeft,
  AlignCenter,
  AlignRight,
} from "lucide-react"
import { useCreditStore } from "@/lib/credit/store"
import { useShallow } from "zustand/react/shallow"
import { resolveDivider } from "@/lib/credit/separators"
import { CreditItem, CreditConfig, DividerStyle, ANIMATION_TYPES, AnimationType, OverlayLayer } from "@/lib/credit/types"
import { resolveAnimationType, resolveStaggerLines } from "@/lib/credit/appearing"
import { plainToRich } from "@/lib/credit/rich"
import { resolveOverlay, OVERLAY_DEFAULTS } from "@/lib/credit/overlay"
import { useMessages } from "@/lib/i18n"
import { toast } from "sonner"
import { RichTextEditor } from "./RichTextEditor"
import { ColorOverride } from "./ColorField"
import { Button } from "@/components/ui/button"
import { Field, FieldRow } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Slider } from "@/components/ui/slider"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

interface SectionProps {
  item: CreditItem
  config: CreditConfig
  updateItem: (id: string, patch: Partial<CreditItem>) => void
}

type NumberKey = {
  [K in keyof CreditItem]-?: NonNullable<CreditItem[K]> extends number ? K : never
}[keyof CreditItem]

// A number of the item. Empty takes the value of the project, shown as the placeholder.
function NumberOverride({
  item, updateItem, field, inherited, min, max, step = 1, className = "h-7 w-24 text-sm",
}: Omit<SectionProps, "config"> & {
  field: NumberKey
  inherited: number
  min?: number
  max?: number
  step?: number
  className?: string
}) {
  return (
    <Input
      type="number" min={min} max={max} step={step}
      value={item[field] ?? ""}
      placeholder={String(inherited)}
      onChange={(e) => {
        const raw = e.target.value
        if (raw === "") { updateItem(item.id, { [field]: undefined }); return }
        const n = Number(raw)
        if (Number.isNaN(n)) return
        updateItem(item.id, { [field]: Math.min(max ?? Infinity, Math.max(min ?? -Infinity, n)) })
      }}
      className={className}
    />
  )
}

// Yes, no, or whatever the project says.
function SwitchOverride({
  value, onChange, on, off,
}: {
  value: boolean | undefined
  onChange: (v: boolean | undefined) => void
  on: string
  off: string
}) {
  const m = useMessages()
  return (
    <Select
      value={value === undefined ? "__global" : value ? "on" : "off"}
      onValueChange={(v) => onChange(v === "__global" ? undefined : v === "on")}
    >
      <SelectTrigger className="h-7 text-sm flex-1"><SelectValue /></SelectTrigger>
      <SelectContent>
        <SelectItem value="__global">{m.globalOption}</SelectItem>
        <SelectItem value="on">{on}</SelectItem>
        <SelectItem value="off">{off}</SelectItem>
      </SelectContent>
    </Select>
  )
}

function Note({ children }: { children: React.ReactNode }) {
  return <span className="text-[10px] text-muted-foreground">{children}</span>
}

// Per-item animation overrides (appearing mode). Shown for text and image items.
function AnimationOverrides({ item, config, updateItem }: SectionProps) {
  const m = useMessages()
  const effectiveType = resolveAnimationType(item, config)
  const effectiveStagger = resolveStaggerLines(item, config)
  const number = { item, updateItem }
  return (
    <div className="border-t pt-2 space-y-2">
      <div className="text-[10px] text-muted-foreground uppercase tracking-wide">{m.itemAnimation}</div>
      <FieldRow label={m.type}>
        <Select
          value={item.animationType ?? "__global"}
          onValueChange={(v) =>
            updateItem(item.id, { animationType: v === "__global" ? undefined : (v as AnimationType) })
          }
        >
          <SelectTrigger className="h-7 text-sm flex-1"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="__global">{m.globalOption}</SelectItem>
            {ANIMATION_TYPES.map((a) => (
              <SelectItem key={a} value={a}>{m[`anim_${a}`]}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </FieldRow>
      {effectiveType === "typewriter" ? (
        <FieldRow label={m.typingSpeed}>
          <NumberOverride {...number} field="typewriterSpeed" inherited={config.typewriterSpeed} min={1} />
          <Note>{m.msEmptyIsGlobal}</Note>
        </FieldRow>
      ) : (
        <>
          <FieldRow label={m.durationS}>
            <NumberOverride {...number} field="animationDuration" inherited={config.animationDuration} min={0.1} step={0.1} />
            <Note>{m.emptyIsGlobal}</Note>
          </FieldRow>
          <FieldRow label={m.lineByLine}>
            <SwitchOverride value={item.staggerLines} on={m.yes} off={m.no}
              onChange={(v) => updateItem(item.id, { staggerLines: v })} />
          </FieldRow>
          {effectiveStagger && (
            <FieldRow label={m.lineInterval}>
              <NumberOverride {...number} field="lineRevealInterval" inherited={config.lineRevealInterval} min={0.1} step={0.1} />
              <Note>{m.sEmptyIsGlobal}</Note>
            </FieldRow>
          )}
        </>
      )}
      {effectiveType.startsWith("slide") && (
        <FieldRow label={m.distance}>
          <NumberOverride {...number} field="animSlideDistance" inherited={config.animSlideDistance} />
        </FieldRow>
      )}
      {effectiveType === "blur" && (
        <FieldRow label={m.blur}>
          <NumberOverride {...number} field="animBlurAmount" inherited={config.animBlurAmount} min={0} />
        </FieldRow>
      )}
      {effectiveType === "zoom" && (
        <>
          <FieldRow label={m.zoomFrom}>
            <NumberOverride {...number} field="animZoomFrom" inherited={config.animZoomFrom} min={0} step={0.1} />
          </FieldRow>
          <FieldRow label={m.zoomTo}>
            <NumberOverride {...number} field="animZoomTo" inherited={config.animZoomTo} min={0} step={0.1} />
          </FieldRow>
        </>
      )}
    </div>
  )
}

function ShadowOverrides({ item, config, updateItem }: SectionProps) {
  const m = useMessages()
  const effectiveOn = item.useTextShadow ?? config.useTextShadow
  const effectiveColor = item.textShadowColor?.trim() ? item.textShadowColor : config.textShadowColor
  const number = { item, updateItem }
  return (
    <div className="border-t pt-2 space-y-2">
      <div className="text-[10px] text-muted-foreground uppercase tracking-wide">{m.itemShadow}</div>
      <FieldRow label={m.state}>
        <SwitchOverride value={item.useTextShadow} on={m.withShadow} off={m.withoutShadow}
          onChange={(v) => updateItem(item.id, { useTextShadow: v })} />
      </FieldRow>
      {effectiveOn && (
        <>
          <FieldRow label={m.color}>
            <ColorOverride label={m.shadowColor} value={item.textShadowColor} effective={effectiveColor}
              onChange={(v) => updateItem(item.id, { textShadowColor: v })} />
          </FieldRow>
          <FieldRow label={m.shadowBlur}>
            <NumberOverride {...number} field="textShadowBlur" inherited={config.textShadowBlur} min={0} />
            <Note>{m.emptyIsGlobal}</Note>
          </FieldRow>
          <FieldRow label={m.offsetX}>
            <NumberOverride {...number} field="textShadowX" inherited={config.textShadowX} />
          </FieldRow>
          <FieldRow label={m.offsetY}>
            <NumberOverride {...number} field="textShadowY" inherited={config.textShadowY} />
          </FieldRow>
          <FieldRow label={m.opacity}>
            <NumberOverride {...number} field="textShadowOpacity" inherited={config.textShadowOpacity} min={0} max={1} step={0.05} />
            <Note>{m.zeroOneEmptyIsGlobal}</Note>
          </FieldRow>
        </>
      )}
    </div>
  )
}

// The image of a logo or a fixed image: preview, upload and remove.
function ImageSource({ item, updateItem }: Omit<SectionProps, "config">) {
  const m = useMessages()
  const inputRef = React.useRef<HTMLInputElement>(null)
  return (
    <>
      {item.imageSrc && (
        <div className="flex items-center gap-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={item.imageSrc} alt="" className="h-12 w-auto max-w-[120px] rounded border object-contain bg-muted" />
          <Button size="sm" variant="ghost" className="h-7 px-2 text-[10px] text-destructive"
            onClick={() => updateItem(item.id, { imageSrc: undefined })}>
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
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = ""
          if (!file) return
          const reader = new FileReader()
          reader.onload = () => updateItem(item.id, { imageSrc: String(reader.result) })
          reader.onerror = () => toast.error(m.imageReadFailed)
          reader.readAsDataURL(file)
        }}
      />
      <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => inputRef.current?.click()}>
        {item.imageSrc ? m.changeImage : m.uploadImage}
      </Button>
    </>
  )
}

export function ItemInspector({ item }: { item: CreditItem }) {
  const m = useMessages()
  const { updateItem, config } = useCreditStore(
    useShallow((s) => ({ updateItem: s.updateItem, config: s.config })),
  )
  const number = { item, updateItem }
  const notInAppearing = config.mode === "appearing" && (
    <p className="text-[10px] text-muted-foreground italic">{m.notInAppearing}</p>
  )

  if (item.type === "spacer") {
    return (
      <div className="space-y-2">
        <FieldRow label={m.heightPx} labelClassName="text-xs">
          <NumberOverride {...number} field="spacerHeight" inherited={config.spacerHeight} min={0} step={4} />
          <Note>{m.emptyIsGlobal}</Note>
        </FieldRow>
        {notInAppearing}
      </div>
    )
  }

  if (item.type === "divider") {
    return (
      <div className="space-y-2">
        <div className="grid grid-cols-3 gap-2">
          <Field label={m.thickness}>
            <NumberOverride {...number} field="dividerThickness" inherited={config.dividerThickness} min={0} className="h-7 text-sm" />
          </Field>
          <Field label={m.widthPct}>
            <NumberOverride {...number} field="dividerWidth" inherited={config.dividerWidth} min={0} max={100} className="h-7 text-sm" />
          </Field>
          <Field label={m.opacity}>
            <NumberOverride {...number} field="dividerOpacity" inherited={config.dividerOpacity} min={0} max={1} step={0.05} className="h-7 text-sm" />
          </Field>
        </div>
        <FieldRow label={m.style} labelClassName="text-[10px]">
          <Select
            value={item.dividerStyle ?? "__global"}
            onValueChange={(v) =>
              updateItem(item.id, { dividerStyle: v === "__global" ? undefined : (v as DividerStyle) })
            }
          >
            <SelectTrigger className="h-7 text-sm flex-1"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="__global">{m.globalOption}</SelectItem>
              <SelectItem value="solid">{m.solid}</SelectItem>
              <SelectItem value="dashed">{m.dashed}</SelectItem>
              <SelectItem value="dotted">{m.dotted}</SelectItem>
            </SelectContent>
          </Select>
        </FieldRow>
        <FieldRow label={m.color} labelClassName="text-[10px]">
          <ColorOverride label={m.dividerColor} value={item.dividerColor} effective={resolveDivider(item, config).color}
            onChange={(v) => updateItem(item.id, { dividerColor: v })} />
        </FieldRow>
        {notInAppearing}
      </div>
    )
  }

  if (item.type === "image") {
    return (
      <div className="space-y-2">
        <ImageSource item={item} updateItem={updateItem} />
        <FieldRow label={m.widthPct} labelClassName="text-[10px]">
          <NumberOverride {...number} field="imageWidth" inherited={config.imageWidth} min={0} max={100} />
          <Note>{m.emptyIsGlobal}</Note>
        </FieldRow>
        {config.mode === "appearing" && (
          <AnimationOverrides item={item} config={config} updateItem={updateItem} />
        )}
      </div>
    )
  }

  if (item.type === "overlay") {
    const o = resolveOverlay(item)
    return (
      <div className="space-y-3">
        <ImageSource item={item} updateItem={updateItem} />
        <Field label={m.posX} hint={`${Math.round(o.x)}%`}>
          <Slider value={[o.x]} min={0} max={100} step={1}
            onValueChange={(v) => updateItem(item.id, { overlayX: v[0] })} />
        </Field>
        <Field label={m.posY} hint={`${Math.round(o.y)}%`}>
          <Slider value={[o.y]} min={0} max={100} step={1}
            onValueChange={(v) => updateItem(item.id, { overlayY: v[0] })} />
        </Field>
        <div className="grid grid-cols-3 gap-2">
          <Field label={m.widthPct}>
            <NumberOverride {...number} field="imageWidth" inherited={config.imageWidth} min={0} max={100} className="h-7 text-sm" />
          </Field>
          <Field label={m.durationS}>
            <NumberOverride {...number} field="overlayDuration" inherited={OVERLAY_DEFAULTS.duration} min={0.1} step={0.5} className="h-7 text-sm" />
          </Field>
          <Field label={m.fadeS}>
            <NumberOverride {...number} field="overlayFade" inherited={OVERLAY_DEFAULTS.fade} min={0} step={0.1} className="h-7 text-sm" />
          </Field>
        </div>
        <FieldRow label={m.layer} labelClassName="text-[10px]">
          <Select
            value={o.layer}
            onValueChange={(v) => updateItem(item.id, { overlayLayer: v as OverlayLayer })}
          >
            <SelectTrigger className="h-7 text-sm flex-1"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="front">{m.layerFront}</SelectItem>
              <SelectItem value="back">{m.layerBack}</SelectItem>
            </SelectContent>
          </Select>
        </FieldRow>
        <p className="text-[10px] text-muted-foreground">{m.overlayHint}</p>
        {notInAppearing}
      </div>
    )
  }

  // Text item: rich editor plus layout/effect overrides
  const alignments = [
    { align: "left", label: m.alignLeft, Icon: AlignLeft },
    { align: "center", label: m.alignCenter, Icon: AlignCenter },
    { align: "right", label: m.alignRight, Icon: AlignRight },
  ] as const
  return (
    <div className="space-y-2">
      <RichTextEditor
        itemId={item.id}
        rich={item.rich ?? plainToRich(item.text)}
        onChange={(rich) => updateItem(item.id, { rich })}
      />
      <div className="flex items-center gap-1">
        <Button
          size="sm"
          variant={item.uppercase ? "secondary" : "ghost"}
          className="h-7 w-7 p-0 text-xs font-bold"
          title={m.uppercase}
          aria-label={m.uppercase}
          aria-pressed={!!item.uppercase}
          onClick={() => updateItem(item.id, { uppercase: !item.uppercase })}
        >
          AA
        </Button>
        <div className="w-px h-5 bg-border mx-1" />
        {alignments.map(({ align, label, Icon }) => (
          <Button
            key={align}
            size="sm"
            variant={item.align === align ? "secondary" : "ghost"}
            className="h-7 w-7 p-0"
            title={label}
            aria-label={label}
            aria-pressed={item.align === align}
            onClick={() => updateItem(item.id, { align: item.align === align ? undefined : align })}
          >
            <Icon className="h-3.5 w-3.5" />
          </Button>
        ))}
      </div>
      {config.mode === "appearing" && (
        <FieldRow label={m.pauseS} labelClassName="text-xs">
          <NumberOverride {...number} field="pauseOverride" inherited={config.pauseDuration} min={0} step={0.5} />
          <Note>{m.emptyIsGlobal}</Note>
        </FieldRow>
      )}
      <FieldRow label={m.blurPx} labelClassName="text-xs">
        <NumberOverride {...number} field="textBlur" inherited={config.textBlur} min={0} step={0.5} />
        <Note>{m.emptyIsGlobal}</Note>
      </FieldRow>
      <div className="border-t pt-2 space-y-2">
        <div className="text-[10px] text-muted-foreground uppercase tracking-wide">{m.textStyle}</div>
        <FieldRow label={m.tracking}>
          <NumberOverride {...number} field="letterSpacing" inherited={config.letterSpacing} step={0.5} />
        </FieldRow>
        <FieldRow label={m.leading}>
          <NumberOverride {...number} field="lineHeight" inherited={config.lineHeight} min={0.1} step={0.1} />
        </FieldRow>
        <FieldRow label={m.noWrapShort}>
          <SwitchOverride value={item.noWrap} on={m.yes} off={m.no}
            onChange={(v) => updateItem(item.id, { noWrap: v })} />
        </FieldRow>
        <FieldRow label={m.boxWidth}>
          <NumberOverride {...number} field="textBoxWidth" inherited={config.textBoxWidth} min={1} max={100} />
        </FieldRow>
      </div>
      <ShadowOverrides item={item} config={config} updateItem={updateItem} />
      {config.mode === "appearing" && (
        <AnimationOverrides item={item} config={config} updateItem={updateItem} />
      )}
    </div>
  )
}

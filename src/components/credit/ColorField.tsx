"use client"

import * as React from "react"
import { useMessages } from "@/lib/i18n"
import { cn } from "@/lib/utils"
import { useFieldName } from "@/components/ui/field"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

// The browser's color picker behind a patch of the current color.
export function ColorSwatch({
  value,
  shown = value,
  onChange,
  className,
  ...name
}: {
  value: string
  // What the patch shows, when it is not the picker's value (an unset color).
  shown?: string
  onChange: (v: string) => void
  className?: string
  "aria-label"?: string
  title?: string
}) {
  const labelledby = useFieldName(name)
  return (
    <div className={cn("relative w-7 h-7 rounded-md border overflow-hidden shrink-0 focus-within:ring-[3px] focus-within:ring-ring/50", className)}>
      <input
        type="color"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-labelledby={labelledby}
        {...name}
        className="absolute inset-0 w-full h-full cursor-pointer opacity-0"
      />
      <div className="w-full h-full" style={{ backgroundColor: shown }} />
    </div>
  )
}

export function ColorInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const m = useMessages()
  return (
    <div className="flex items-center gap-2">
      <ColorSwatch value={value} onChange={onChange} className="w-9 h-9" />
      <Input
        value={value}
        title={m.hexColor}
        onChange={(e) => onChange(e.target.value)}
        className="flex-1 font-mono text-xs"
      />
    </div>
  )
}

// A color of an item: empty takes the project's.
export function ColorOverride({
  label,
  value,
  effective,
  onChange,
}: {
  label: string
  value: string | undefined
  effective: string
  onChange: (v: string | undefined) => void
}) {
  const m = useMessages()
  return (
    <>
      <ColorSwatch value={effective} onChange={onChange} />
      <Input
        value={value ?? ""}
        placeholder={m.global}
        title={m.hexColor}
        onChange={(e) => onChange(e.target.value === "" ? undefined : e.target.value)}
        className="h-7 flex-1 font-mono text-xs"
      />
      {value != null && (
        <Button size="sm" variant="ghost" className="h-7 px-2 text-[10px]"
          aria-label={m.useGlobal(label)} onClick={() => onChange(undefined)}>
          {m.global}
        </Button>
      )}
    </>
  )
}

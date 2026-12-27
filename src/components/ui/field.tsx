"use client"

import * as React from "react"

import { cn } from "@/lib/utils"
import { Label } from "@/components/ui/label"

// The label of the field a control is in. Controls take their name from it
// unless they are given one, so a visible label always names its control.
const FieldContext = React.createContext<string | undefined>(undefined)

export function useFieldName(props: { "aria-label"?: string; "aria-labelledby"?: string }) {
  const field = React.useContext(FieldContext)
  if (props["aria-label"] || props["aria-labelledby"]) return props["aria-labelledby"]
  return field
}

// Label over the control, with its value or unit at the end.
function Field({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) {
  const id = React.useId()
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <Label id={id} asChild className="text-xs text-muted-foreground"><span>{label}</span></Label>
        {hint && <span className="text-[10px] text-muted-foreground">{hint}</span>}
      </div>
      <FieldContext.Provider value={id}>{children}</FieldContext.Provider>
    </div>
  )
}

// Label beside the control.
function FieldRow({
  label,
  children,
  className,
  labelClassName = "text-[10px] w-16",
}: {
  label: string
  children: React.ReactNode
  className?: string
  labelClassName?: string
}) {
  const id = React.useId()
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <span id={id} className={cn("text-muted-foreground whitespace-nowrap", labelClassName)}>{label}</span>
      <FieldContext.Provider value={id}>{children}</FieldContext.Provider>
    </div>
  )
}

export { Field, FieldRow }

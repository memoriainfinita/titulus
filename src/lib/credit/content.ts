import type { CreditItem, CreditMode } from "./types"

// Whether the video would show anything at all.
export function hasContent(items: CreditItem[], mode: CreditMode): boolean {
  return items.some((item) => {
    if (item.type === "text") return item.text.trim() !== ""
    if (item.type === "image") return !!item.imageSrc
    if (mode === "appearing") return false
    return item.type === "divider" || (item.type === "overlay" && !!item.imageSrc)
  })
}

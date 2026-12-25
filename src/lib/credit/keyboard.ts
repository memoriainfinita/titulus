const TAGS = new Set(["INPUT", "TEXTAREA", "SELECT", "BUTTON"])
const ROLES = new Set(["button", "tab", "menuitem", "menuitemcheckbox", "menuitemradio"])

// True when the event target is an element that should receive the keystroke
// itself (typing or activating), so global shortcuts must not hijack it.
export function isInteractiveTarget(target: EventTarget | null): boolean {
  // Not `instanceof`: in a separate window elements have that window's classes.
  if (!target || (target as Node).nodeType !== 1) return false
  const el = target as HTMLElement
  if (TAGS.has(el.tagName)) return true
  if (el.isContentEditable) return true
  const editable = el.getAttribute("contenteditable")
  if (editable === "true" || editable === "") return true
  if (ROLES.has(el.getAttribute("role") ?? "")) return true
  // The dock's separators are sliders. The app's own sliders let the key through.
  return el.dataset?.tsl === "separator"
}

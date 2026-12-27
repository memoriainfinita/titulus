import { messages } from "@/lib/i18n"

// A project name as a file name: letters of any alphabet and digits, joined by hyphens.
export function safeFileName(name: string): string {
  const safe = name.normalize("NFC").toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "")
  return safe || messages().fallbackFileName
}

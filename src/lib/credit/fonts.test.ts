import { describe, it, expect } from "vitest"
import {
  buildGoogleFontUrl,
  buildFontFaceRule,
  buildSystemFontFamily,
  fontFormatFromDataUrl,
  buildGoogleFontFamily,
  cssFamilyName,
  findFont,
} from "./fonts"

describe("buildGoogleFontUrl", () => {
  it("encodes spaces in the family name as plus signs", () => {
    const url = buildGoogleFontUrl("Playfair Display", ["400"])
    expect(url).toContain("family=Playfair+Display")
  })

  it("omits the weight axis for a single weight", () => {
    const url = buildGoogleFontUrl("Inter", ["400"])
    expect(url).not.toContain(":wght@")
    expect(url).toBe(
      "https://fonts.googleapis.com/css2?family=Inter&display=swap",
    )
  })

  it("joins multiple weights with semicolons on the wght axis", () => {
    const url = buildGoogleFontUrl("Inter", ["300", "400", "700"])
    expect(url).toContain(":wght@300;400;700")
  })

  it("defaults to 400 and 700 weights when none are given", () => {
    const url = buildGoogleFontUrl("Roboto")
    expect(url).toContain(":wght@400;700")
  })

  it("always requests display=swap", () => {
    expect(buildGoogleFontUrl("Lato", ["400"])).toContain("display=swap")
  })
})

describe("fontFormatFromDataUrl", () => {
  it("maps known font mime types to format hints", () => {
    expect(fontFormatFromDataUrl("data:font/ttf;base64,AA")).toBe("truetype")
    expect(fontFormatFromDataUrl("data:font/otf;base64,AA")).toBe("opentype")
    expect(fontFormatFromDataUrl("data:font/woff2;base64,AA")).toBe("woff2")
    expect(fontFormatFromDataUrl("data:font/woff;base64,AA")).toBe("woff")
  })

  it("returns undefined for an unknown or generic mime", () => {
    expect(fontFormatFromDataUrl("data:application/octet-stream;base64,AA")).toBeUndefined()
  })
})

describe("buildFontFaceRule", () => {
  it("quotes the data url src and includes family and swap", () => {
    const rule = buildFontFaceRule("'My Font'", "data:font/ttf;base64,AAAA")
    expect(rule).toContain("font-family: 'My Font'")
    expect(rule).toContain(`url("data:font/ttf;base64,AAAA")`)
    expect(rule).toContain("format('truetype')")
    expect(rule).toContain("font-display: swap")
  })

  it("omits the format hint when the mime is unknown", () => {
    const rule = buildFontFaceRule("'X'", "data:application/octet-stream;base64,AAAA")
    expect(rule).not.toContain("format(")
    expect(rule).toContain(`url("data:application/octet-stream;base64,AAAA")`)
  })
})

describe("cssFamilyName", () => {
  it("escapes quotes and backslashes", () => {
    expect(cssFamilyName("Mi letra")).toBe("'Mi letra'")
    expect(cssFamilyName("L'Art")).toBe("'L\\'Art'")
    expect(cssFamilyName("a\\b")).toBe("'a\\\\b'")
  })
})

describe("buildGoogleFontFamily", () => {
  it("ends in a generic family CSS knows", () => {
    expect(buildGoogleFontFamily("Inter", "sans-serif")).toBe("'Inter', sans-serif")
    expect(buildGoogleFontFamily("Pacifico", "display")).toBe("'Pacifico', sans-serif")
    expect(buildGoogleFontFamily("Allura", "handwriting")).toBe("'Allura', cursive")
  })
})

describe("findFont", () => {
  it("finds a font by name, whatever fallback it was saved with", () => {
    const inter = { id: "1", name: "Inter", source: "google" as const, family: "'Inter', sans-serif" }
    expect(findFont([inter], "google", "Inter")).toBe(inter)
    expect(findFont([inter], "custom", "Inter")).toBeUndefined()
  })
})

describe("buildSystemFontFamily", () => {
  it("quotes multi-word names and appends their generic fallback", () => {
    expect(buildSystemFontFamily("Times New Roman")).toBe("'Times New Roman', serif")
    expect(buildSystemFontFamily("Courier New")).toBe("'Courier New', monospace")
  })

  it("leaves single-word names unquoted with their fallback", () => {
    expect(buildSystemFontFamily("Arial")).toBe("Arial, sans-serif")
    expect(buildSystemFontFamily("Georgia")).toBe("Georgia, serif")
  })

  it("returns system-ui as-is (already a generic family)", () => {
    expect(buildSystemFontFamily("system-ui")).toBe("system-ui")
  })

  it("falls back to sans-serif for names outside the catalog", () => {
    expect(buildSystemFontFamily("Whatever Font")).toBe("'Whatever Font', sans-serif")
  })
})

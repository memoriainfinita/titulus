import { describe, it, expect } from "vitest"
import { pickLang } from "."
import { es } from "./es"
import { en } from "./en"

describe("pickLang", () => {
  it("takes the first language of the browser that the app has", () => {
    expect(pickLang(null, ["es-MX", "en"])).toBe("es")
    expect(pickLang(null, ["ca", "es", "en"])).toBe("es")
    expect(pickLang(null, ["en-US", "es"])).toBe("en")
    expect(pickLang(null, ["fr"])).toBe("en")
  })

  it("the one chosen in the app wins", () => {
    expect(pickLang("en", ["es"])).toBe("en")
    expect(pickLang("xx", ["es"])).toBe("es")
  })
})

describe("dictionaries", () => {
  it("have the same messages, none empty and no Spanish left in the English one", () => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(es).sort())
    for (const [key, value] of Object.entries(en)) {
      const text = typeof value === "function" ? (value as (...a: unknown[]) => string)("1", "2") : value
      expect(text, key).not.toBe("")
      expect(text, key).not.toMatch(/[áéíóúñ¿¡]/)
    }
  })
})

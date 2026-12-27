// Built-in presets: a look (typeface, colors and effects). They leave alone the
// mode, the format, the speeds, the layout and the background image.

import { CreditConfig, DEFAULT_CONFIG } from "./types"

const LOOK_KEYS = [
  "fontFamily", "fontWeight", "fontSize", "letterSpacing", "lineHeight",
  "textColor", "backgroundColor", "useGradient", "gradientFrom", "gradientTo", "gradientAngle",
  "useTextShadow", "textShadowColor", "textShadowBlur", "textShadowX", "textShadowY", "textShadowOpacity",
  "textBlur", "vignetteEnabled", "vignetteHeight",
] as const satisfies readonly (keyof CreditConfig)[]

export type Look = Pick<CreditConfig, (typeof LOOK_KEYS)[number]>

const BASE_LOOK = Object.fromEntries(LOOK_KEYS.map((k) => [k, DEFAULT_CONFIG[k]])) as unknown as Look

export type PresetId = "classic" | "minimal" | "epic" | "neon" | "documentary" | "elegant"

const LOOKS: Record<PresetId, Partial<Look>> = {
  classic: {
    fontFamily: "'Playfair Display', serif",
    textColor: "#f5e6c8",
    fontSize: 80,
  },
  minimal: {
    fontFamily: "'Inter', sans-serif",
    backgroundColor: "#0a0a0a",
    useGradient: true,
    gradientFrom: "#0a0a0a",
    gradientTo: "#1f1f1f",
    fontSize: 64,
    fontWeight: 300,
    letterSpacing: 2,
  },
  epic: {
    fontFamily: "'Cinzel', serif",
    textColor: "#d4af37",
    textShadowColor: "#d4af37",
    textShadowBlur: 20,
    fontSize: 88,
    fontWeight: 700,
  },
  neon: {
    fontFamily: "'Bebas Neue', sans-serif",
    textColor: "#ff00ff",
    textShadowColor: "#ff00ff",
    textShadowBlur: 25,
    textShadowY: 0,
    fontSize: 96,
    letterSpacing: 4,
  },
  documentary: {
    fontFamily: "'Roboto', sans-serif",
    textColor: "#e8e8e8",
    backgroundColor: "#1a1a1a",
    useTextShadow: false,
    fontSize: 56,
    fontWeight: 500,
  },
  elegant: {
    fontFamily: "'Dancing Script', cursive",
    textColor: "#f5e6c8",
    textShadowBlur: 15,
    fontSize: 100,
    fontWeight: 600,
  },
}

export const PRESET_IDS = Object.keys(LOOKS) as PresetId[]

export function presetLook(id: PresetId): Look {
  return { ...BASE_LOOK, ...LOOKS[id] }
}

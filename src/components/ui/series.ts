import type { AssistantId } from "@/lib/types";

/**
 * Assistant series colours, for charts and legend keylines.
 *
 * These are presentation, not domain, which is why they live here rather than
 * beside the weights in src/lib/types.ts. They are *tuned*, not brand-true:
 * six saturated vendor hexes at full chroma on a near-black instrument reads
 * as confetti, and two of them collide with the accent — Copilot's brand
 * yellow (#f59e0b) is very nearly Sodium, and Claude's (#d97757) is close
 * enough to be ambiguous at 2px.
 *
 * So the set is pulled to roughly matched lightness, Claude is pushed red away
 * from the accent, and Copilot is deliberately desaturated to a warm grey-gold.
 * Losing Copilot's yellow is a real cost, paid on purpose: exactly one warm
 * saturated hue is allowed on the page and it belongs to Cited.
 *
 * Use as 2px series strokes and 8x2px legend keylines. Never as fills — a
 * filled area chart in six hues is the thing this whole system avoids.
 */
export const SERIES_COLOR: Record<AssistantId, string> = {
  chatgpt: "#2FBF97",
  "ai-overviews": "#5A9BF6",
  gemini: "#9B87F5",
  perplexity: "#38BFD4",
  claude: "#DC7B5E",
  copilot: "#B79A5E",
};

/**
 * The same set as `var()` references. Prefer these in inline styles and SVG
 * presentation attributes so a token change propagates without a rebuild of
 * anything that hard-coded a hex.
 */
export const SERIES_VAR: Record<AssistantId, string> = {
  chatgpt: "var(--color-series-chatgpt)",
  "ai-overviews": "var(--color-series-ai-overviews)",
  gemini: "var(--color-series-gemini)",
  perplexity: "var(--color-series-perplexity)",
  claude: "var(--color-series-claude)",
  copilot: "var(--color-series-copilot)",
};

export function seriesColor(id: AssistantId): string {
  return SERIES_VAR[id];
}

/**
 * The brand's own series. Sodium, always — in any chart where competitors are
 * also plotted, "your brand" is the accent and nothing else is.
 */
export const BRAND_SERIES = "var(--color-sodium-300)";

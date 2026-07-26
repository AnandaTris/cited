/**
 * Polarity, as a user preference rather than a property of the route.
 *
 * Before this, `/`, `/scan` and the auth pages hardcoded `className="paper"` and
 * each exported its own `viewport = { colorScheme: "light" }`, while `/app` and
 * `/dashboard` stayed dark. Polarity was therefore a fact about which URL you
 * were on, and there was no way for a reader to disagree with it.
 *
 * Now `<html>` carries two attributes and everything else follows from them:
 *
 *   data-theme         "light" | "dark" — the RESOLVED polarity. This is what
 *                      globals.css keys the ink ramp off, via
 *                      `:root[data-theme="light"]`.
 *   data-theme-choice  "system" | "light" | "dark" — what the reader actually
 *                      asked for. "system" is not a third polarity; it means
 *                      "resolve from prefers-color-scheme and keep following it".
 *
 * Both are stamped by THEME_INIT_SCRIPT before first paint, so there is no flash
 * of the wrong ground and no layout shift. `data-theme-choice` exists separately
 * because it is the only way to render the toggle's selected cell correctly in
 * the server HTML: CSS can match an attribute, and cannot read localStorage.
 *
 * `.paper` and `.instrument` are untouched by any of this. They remain local
 * scopes — `.instrument` is what lets a dark readout sit inside a light page,
 * and it is the reason this file does not simply invert everything at the root.
 */

export const THEME_STORAGE_KEY = "cited-theme";

/** What the reader chose. Not a polarity — "system" resolves to one. */
export type ThemeChoice = "system" | "light" | "dark";

/** What actually got painted. */
export type Polarity = "light" | "dark";

export const THEME_CHOICES: readonly ThemeChoice[] = ["system", "light", "dark"];

/**
 * Human labels. Mono, uppercase, set at `t-micro` — DESIGN.md §2.11 forbids
 * icons on the marketing page, so the control is worded rather than drawn. That
 * is also the accessible option: three glyphs would each need a label anyway.
 */
export const THEME_LABELS: Record<ThemeChoice, string> = {
  system: "Auto",
  light: "Light",
  dark: "Dark",
};

/**
 * The canvas per polarity. These MUST track `--color-ink-000` in the matching
 * scope in globals.css — dark from `@theme static`, light from `.paper`.
 *
 * They are duplicated here because `<meta name="theme-color">` is browser chrome
 * and cannot read a custom property. tests/theme.test.ts parses globals.css and
 * asserts both values still match, because the old hardcoded `#08090b` in the
 * root layout had already drifted two revisions of the ramp behind.
 */
export const CANVAS: Record<Polarity, string> = {
  dark: "#0a0d13",
  light: "#f7f9fc",
};

export function isThemeChoice(value: unknown): value is ThemeChoice {
  return value === "system" || value === "light" || value === "dark";
}

/** The media query the "system" choice follows. */
export const LIGHT_QUERY = "(prefers-color-scheme: light)";

/**
 * Runs before first paint, as the first child of <body>.
 *
 * Deliberately not a module: it has to execute synchronously during HTML parsing,
 * before the browser has painted anything, or the reader sees the server's guess
 * first and then a flip. Hand-written rather than generated so what ships is
 * exactly what is reviewed here.
 *
 * `prefers-color-scheme` resolves to light for a user who has expressed no
 * preference, so an unconfigured visitor gets the paper ground the landing page
 * shipped with. The catch falls back to dark, which is the @theme default and
 * therefore the one that needs no attribute to be correct.
 */
export const THEME_INIT_SCRIPT = `(function(){var e=document.documentElement;e.classList.remove("no-js");try{var s=localStorage.getItem(${JSON.stringify(
  THEME_STORAGE_KEY,
)});var c=s==="light"||s==="dark"?s:"system";e.dataset.themeChoice=c;e.dataset.theme=c==="system"?(window.matchMedia(${JSON.stringify(
  LIGHT_QUERY,
)}).matches?"light":"dark"):c}catch(_){e.dataset.theme="dark";e.dataset.themeChoice="system"}})();`;

/**
 * `<html class="no-js">` ships in the server HTML and the script above removes
 * it. Without JS the ramp stays at its @theme default and the toggle is a dead
 * control, so globals.css hides it — a switch that does nothing is worse than no
 * switch. The class is removed before first paint, so it never flickers.
 */
export const NO_JS_CLASS = "no-js";

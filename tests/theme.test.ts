import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import {
  CANVAS,
  LIGHT_QUERY,
  NO_JS_CLASS,
  THEME_CHOICES,
  THEME_INIT_SCRIPT,
  THEME_LABELS,
  THEME_STORAGE_KEY,
} from "../src/lib/theme";

/**
 * Polarity as a reader preference, asserted rather than described.
 *
 * Companion to tests/tokens.test.ts, which asserts what the two ramps ARE. This
 * file asserts the machinery that decides WHICH one is live, and it exists
 * because every failure mode here is silent:
 *
 *   - A new `.paper .foo` rule without its `:root[data-theme="light"]` twin
 *     works perfectly on every route that still wraps itself in `.paper` — i.e.
 *     none of them — and does nothing at all in light mode.
 *   - A second hardcoded copy of the canvas hex drifts. The one in the root
 *     layout's `themeColor` had already drifted two revisions of the ink ramp
 *     before this change (`#08090b` against a `#0a0d13` canvas).
 *   - A route re-exporting `viewport.colorScheme` re-pins its own polarity, and
 *     looks completely fine to anyone whose OS happens to agree with it.
 *   - A selected-state `box-shadow` on the toggle deletes its own focus ring,
 *     which a screenshot review cannot see.
 */

const ROOT = process.cwd();
const CSS = readFileSync(join(ROOT, "src/app/globals.css"), "utf8");

/** Comments first: several of them quote selectors, braces and all. */
const SHEET = CSS.replace(/\/\*[\s\S]*?\*\//g, "");

const ROOT_LIGHT = ':root[data-theme="light"]';
const HTML_LIGHT = 'html[data-theme="light"]';

/**
 * Every selector list in the sheet, normalised. A "list" is the run of text
 * before a `{` that contains no brace or semicolon — so declarations never
 * match, and at-rule preludes are recognisable by their leading `@`.
 */
function selectorLists(css: string): string[][] {
  const lists: string[][] = [];
  for (const match of css.matchAll(/(?<=^|[{};])([^{};]+)\{/g)) {
    const raw = match[1].trim();
    if (raw === "" || raw.startsWith("@")) continue;
    lists.push(
      raw
        .split(",")
        .map((selector) => selector.replace(/\s+/g, " ").trim())
        .filter(Boolean),
    );
  }
  return lists;
}

/** The declaration body of the first rule whose list contains `selector`. */
function bodyOf(css: string, selector: string): string {
  const index = css.indexOf(selector);
  if (index === -1) throw new Error(`no rule mentioning \`${selector}\``);
  const open = css.indexOf("{", index);
  let depth = 0;
  for (let i = open; i < css.length; i += 1) {
    if (css[i] === "{") depth += 1;
    if (css[i] === "}") {
      depth -= 1;
      if (depth === 0) return css.slice(open + 1, i);
    }
  }
  throw new Error(`unbalanced braces after \`${selector}\``);
}

function tokenIn(css: string, selector: string, name: string): string {
  const body = bodyOf(css, selector);
  const match = body.match(new RegExp(`--color-${name}:\\s*([^;]+);`));
  if (!match) throw new Error(`\`${selector}\` does not declare --color-${name}`);
  return match[1].trim();
}

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) walk(path, out);
    else if (/\.tsx?$/.test(entry)) out.push(path);
  }
  return out;
}

describe("the paper scope is reachable from the root", () => {
  it("gives every .paper rule a root-attribute counterpart", () => {
    // THE load-bearing one. `.paper` survives as a local scope — a light region
    // inside a dark page — so a rule keyed on it is not wrong, it is just half
    // the statement. The global switch is an attribute on <html>, and a rule
    // that only names `.paper` is now dead code on every real route.
    const orphans: string[] = [];

    for (const list of selectorLists(SHEET)) {
      for (const selector of list) {
        // `html:has(.paper)` mentions .paper without descending from it.
        if (!/(?:^|\s)\.paper(?:\s|$)/.test(selector)) continue;

        const rest = selector.replace(/^\.paper\s*/, "");
        const twin = rest === "" ? ROOT_LIGHT : `${ROOT_LIGHT} ${rest}`;
        if (!list.includes(twin)) orphans.push(`${selector}  (wants: ${twin})`);
      }
    }

    expect(orphans, `\n${orphans.join("\n")}\n`).toEqual([]);
  });

  it("lands the stock on <html> for the root-driven case too", () => {
    // tests/tokens.test.ts asserts the `html:has(.paper)` half. This asserts the
    // half that fires when the attribute is on <html> and there is no `.paper`
    // element anywhere on the page — which is now every route.
    const list = selectorLists(SHEET).find((l) => l.includes("html:has(.paper)"));
    expect(list, "no rule for html:has(.paper)").toBeDefined();
    expect(list).toContain(HTML_LIGHT);
  });

  it("keeps .paper last in the token block, where tokens.test.ts looks for it", () => {
    // tokens.test.ts finds the light ramp by matching `.paper {` at line start.
    // Reordering the selector list silently orphans the entire paper suite —
    // it throws rather than failing an assertion, which is easy to misread.
    expect(CSS).toMatch(new RegExp(`^${ROOT_LIGHT.replace(/[[\]().*+?^$|\\]/g, "\\$&")},\\n\\.paper \\{`, "m"));
  });
});

describe("the canvas is not duplicated by hand", () => {
  it.each([
    ["dark", "@theme static"],
    ["light", ROOT_LIGHT],
  ] as const)("matches --color-ink-000 in the %s scope", (polarity, selector) => {
    // src/lib/theme.ts has to carry these as literals, because
    // `<meta name="theme-color">` is browser chrome and cannot read a custom
    // property. That makes it a second source of truth, so it gets a test.
    expect(CANVAS[polarity]).toBe(tokenIn(SHEET, selector, "ink-000"));
  });

  it("declares the same light canvas in the literal html rule", () => {
    expect(bodyOf(SHEET, "html:has(.paper)")).toContain(CANVAS.light);
  });
});

describe("no route re-pins its own polarity", () => {
  it("declares colorScheme in the root layout and nowhere else", () => {
    // `/`, `/scan` and `/(auth)` each used to export
    // `viewport = { colorScheme: "light" }`, which is what made polarity a fact
    // about the URL. A route that reintroduces one looks fine to any reviewer
    // whose own OS agrees with it.
    const offenders = walk(join(ROOT, "src/app"))
      .filter((path) => /colorScheme|themeColor/.test(readFileSync(path, "utf8")))
      .map((path) => path.slice(ROOT.length + 1));

    expect(offenders).toEqual(["src/app/layout.tsx"]);
  });

  it("advertises both grounds from the root layout", () => {
    const layout = readFileSync(join(ROOT, "src/app/layout.tsx"), "utf8");
    expect(layout).toContain('colorScheme: "light dark"');
    // Media-scoped, so the default case tracks the OS. ThemeToggle rewrites
    // these when a reader overrides it.
    expect(layout).toMatch(/media:\s*"\(prefers-color-scheme: dark\)"/);
    expect(layout).toMatch(/media:\s*"\(prefers-color-scheme: light\)"/);
    expect(layout).toContain("suppressHydrationWarning");
  });
});

/**
 * The init script, actually executed.
 *
 * Every global it touches arrives as a function parameter, so this needs no DOM
 * implementation and tests the shipped string rather than a paraphrase of it.
 */
function runInitScript(options: {
  stored?: string | null;
  prefersLight?: boolean;
  storageThrows?: boolean;
}): { dataset: Record<string, string>; classes: Set<string> } {
  const dataset: Record<string, string> = {};
  const classes = new Set([NO_JS_CLASS, "antialiased"]);

  const documentElement = {
    dataset,
    classList: { remove: (name: string) => void classes.delete(name) },
  };

  const localStorage = {
    getItem(key: string) {
      if (options.storageThrows) throw new Error("storage disabled");
      return key === THEME_STORAGE_KEY ? (options.stored ?? null) : null;
    },
  };

  const fakeWindow = {
    localStorage,
    matchMedia: (query: string) => ({
      matches: query === LIGHT_QUERY ? Boolean(options.prefersLight) : false,
    }),
  };

  new Function("document", "window", "localStorage", THEME_INIT_SCRIPT)(
    { documentElement },
    fakeWindow,
    localStorage,
  );

  return { dataset, classes };
}

describe("the pre-paint script", () => {
  it("follows the OS when nothing is stored", () => {
    expect(runInitScript({ stored: null, prefersLight: true }).dataset).toEqual({
      theme: "light",
      themeChoice: "system",
    });
    expect(runInitScript({ stored: null, prefersLight: false }).dataset).toEqual({
      theme: "dark",
      themeChoice: "system",
    });
  });

  it.each(["light", "dark"] as const)("honours a stored %s over the OS", (stored) => {
    const { dataset } = runInitScript({ stored, prefersLight: stored === "dark" });
    expect(dataset.theme).toBe(stored);
    expect(dataset.themeChoice).toBe(stored);
  });

  it("treats an unrecognised stored value as no preference", () => {
    // The key is reader-writable via devtools and survives a rename of the
    // choice vocabulary. It must never reach the attribute unvalidated, or a
    // stale `data-theme="sepia"` matches no scope and the ramp silently
    // resolves to @theme's dark while the toggle shows nothing selected.
    const { dataset } = runInitScript({ stored: "sepia", prefersLight: true });
    expect(dataset.theme).toBe("light");
    expect(dataset.themeChoice).toBe("system");
  });

  it("falls back to dark when storage throws", () => {
    // Safari in private mode. Dark is the right fallback because it is @theme's
    // own default, so the attribute and the stylesheet agree either way.
    const { dataset } = runInitScript({ storageThrows: true, prefersLight: true });
    expect(dataset).toEqual({ theme: "dark", themeChoice: "system" });
  });

  it("clears no-js on every path, including the failing one", () => {
    for (const options of [{ prefersLight: true }, { storageThrows: true }]) {
      const { classes } = runInitScript(options);
      expect(classes.has(NO_JS_CLASS), JSON.stringify(options)).toBe(false);
      expect(classes.has("antialiased"), "removed more than it should").toBe(true);
    }
  });

  it("hides the control when the script never ran", () => {
    // A switch that does nothing is worse than no switch.
    expect(SHEET).toMatch(new RegExp(`\\.${NO_JS_CLASS} \\.theme-toggle\\s*\\{[^}]*display:\\s*none`));
  });
});

describe("the toggle", () => {
  const TOGGLE = readFileSync(join(ROOT, "src/components/ui/ThemeToggle.tsx"), "utf8");

  it("styles its selected cell without a box-shadow", () => {
    // `:focus-visible` in this system IS a box-shadow. A selected-state
    // box-shadow outranks it on specificity and deletes the focus ring on the
    // one cell most likely to be focused, which no screenshot review catches.
    const selected = SHEET.match(
      /html\[data-theme-choice="system"\] \.theme-cell\[data-theme-cell="system"\][^{]*\{[^}]*\}/g,
    );
    expect(selected, "no selected-cell rule").not.toBeNull();
    for (const rule of selected!) expect(rule).not.toContain("box-shadow");
  });

  it("does not clip the focus ring", () => {
    // The ring's outer 3px glow lives outside the box. `overflow-hidden` on the
    // group eats it, and on the dark ground that glow is most of the ring.
    expect(TOGGLE).not.toMatch(/theme-toggle[^"]*overflow-hidden/);
  });

  it("is a radiogroup with a roving tab stop", () => {
    expect(TOGGLE).toContain('role="radiogroup"');
    expect(TOGGLE).toContain('role="radio"');
    expect(TOGGLE).toContain("aria-checked");
    expect(TOGGLE).toMatch(/tabIndex=\{choice === value \? 0 : -1\}/);
  });

  it("handles both axes of arrow key, plus Home and End", () => {
    // Roving tabindex makes only the checked cell reachable by Tab. If the arrow
    // handler is incomplete, a keyboard user cannot change the theme at all —
    // the control becomes a trap rather than merely awkward.
    for (const key of ["ArrowRight", "ArrowLeft", "ArrowUp", "ArrowDown", "Home", "End"]) {
      expect(TOGGLE, `${key} unhandled`).toContain(`"${key}"`);
    }
  });

  it("is never hidden by a class on itself", () => {
    // ThemeToggle sets `inline-flex` in its own base classes. Tailwind resolves
    // two competing display utilities by its canonical sort order, NOT by the
    // order they appear in the attribute — so `<ThemeToggle className="hidden
    // lg:inline-flex" />` lost, and the toggle rendered inside a 390px nav.
    // Hiding has to be done by a wrapper, which a child cannot outrank.
    const offenders = walk(join(ROOT, "src"))
      .flatMap((path) => {
        const source = readFileSync(path, "utf8");
        return [...source.matchAll(/<ThemeToggle[^/>]*className="([^"]*)"/g)]
          .filter(([, classes]) => /(?:^|\s|:)(?:hidden|flex|block|inline|contents|grid)(?:\s|$)/.test(classes))
          .map(([, classes]) => `${path.slice(ROOT.length + 1)}: "${classes}"`);
      });

    expect(offenders, `\n${offenders.join("\n")}\n`).toEqual([]);
  });

  it("labels every choice", () => {
    for (const choice of THEME_CHOICES) {
      expect(THEME_LABELS[choice], choice).toBeTruthy();
    }
    expect(new Set(Object.values(THEME_LABELS)).size).toBe(THEME_CHOICES.length);
  });
});

describe("the flip", () => {
  it("transitions colour only, and nothing that moves", () => {
    // §2.7 rule 1: transform and opacity only, and never layout. A polarity
    // flip is a colour event — the moment someone adds `all` or a geometric
    // property here, every element on the page animates its box on every
    // toggle, which is both expensive and a lie about what changed.
    const body = bodyOf(SHEET, "html[data-theme-shift] *");
    expect(body).toMatch(/transition:/);
    for (const forbidden of [
      "all",
      "width",
      "height",
      "margin",
      "padding",
      "transform",
      "top",
      "left",
      "inset",
    ]) {
      expect(body, `transitions ${forbidden}`).not.toMatch(
        new RegExp(`(?:^|[\\s,:])${forbidden}(?:$|[\\s,;])`),
      );
    }
  });

  it("is gated behind a reduced-motion preference", () => {
    const index = SHEET.indexOf("html[data-theme-shift] *");
    const preceding = SHEET.slice(0, index);
    expect(preceding.lastIndexOf("prefers-reduced-motion: no-preference")).toBeGreaterThan(
      preceding.lastIndexOf("}") - 400,
    );
  });
});

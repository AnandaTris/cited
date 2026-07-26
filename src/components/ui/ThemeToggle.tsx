"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import {
  CANVAS,
  LIGHT_QUERY,
  THEME_CHOICES,
  THEME_LABELS,
  THEME_STORAGE_KEY,
  isThemeChoice,
  type Polarity,
  type ThemeChoice,
} from "@/lib/theme";

import { cx } from "./cx";

/**
 * The polarity control — DESIGN.md §2.6 and §2.11.
 *
 * A labelled three-cell segmented control, not an icon. §2.11 forbids icons on
 * the marketing page outright, and a sun/moon pair could not express the third
 * state anyway: "Auto" is not a polarity, it is a standing instruction to follow
 * the operating system. Words also mean the control needs no tooltip, which is
 * the accessibility win as well as the honest one.
 *
 * WHY THE SELECTED CELL IS STYLED IN CSS AND NOT FROM STATE
 *
 * The server cannot know the reader's choice — it lives in localStorage — so a
 * component that drove its own appearance from React state would render "Auto"
 * selected, paint, and then jump to the real answer after hydration. Instead
 * `html[data-theme-choice]` is stamped before first paint by THEME_INIT_SCRIPT
 * and globals.css matches on it (see `.theme-cell`), so the selected cell is
 * correct in the very first frame and never moves.
 *
 * React therefore owns only what CSS cannot express: `aria-checked` and the
 * roving `tabIndex`. Those two DO start wrong in the server HTML and are
 * corrected on mount, which is what `suppressHydrationWarning` is acknowledging
 * below — a deliberate, bounded mismatch on two attributes, not a licence.
 *
 * ARIA: a radiogroup rather than three toggle buttons, because the states are
 * mutually exclusive. That brings the expected keyboard contract with it —
 * one tab stop for the whole group, arrows move *and* select, Home/End jump.
 */

/** Resolve a choice against the OS. Client-only: touches matchMedia. */
function resolve(choice: ThemeChoice): Polarity {
  if (choice !== "system") return choice;
  return window.matchMedia(LIGHT_QUERY).matches ? "light" : "dark";
}

/**
 * Point browser chrome at the ground we actually painted.
 *
 * Next renders two media-scoped `theme-color` metas, one per OS scheme. When the
 * reader overrides the OS those are both wrong, so rather than fight the head's
 * insertion order with an un-scoped meta — the browser honours the first meta
 * whose media matches, and we do not control that order — both are set to the
 * resolved canvas. On "system" each goes back to describing its own scheme.
 */
function paintChrome(choice: ThemeChoice, polarity: Polarity): void {
  const metas = document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]');
  for (const meta of metas) {
    const scheme: Polarity = meta.media.includes("dark") ? "dark" : "light";
    meta.content = CANVAS[choice === "system" ? scheme : polarity];
  }
}

export interface ThemeToggleProps {
  className?: string;
}

export default function ThemeToggle({ className }: ThemeToggleProps) {
  const [choice, setChoice] = useState<ThemeChoice>("system");
  const cells = useRef<(HTMLButtonElement | null)[]>([]);
  const shiftTimer = useRef<number | undefined>(undefined);

  /**
   * Apply, and let the flip transition.
   *
   * `data-theme-shift` licenses the colour-only transition in globals.css for
   * one beat. It is stamped rather than always-on because a permanent
   * `transition` on every element's background would also smear ordinary hover
   * and scroll work — §2.7 rule 1 is about what is allowed to move, and here
   * nothing but colour is allowed to, briefly.
   */
  const apply = useCallback((next: ThemeChoice) => {
    const root = document.documentElement;
    const polarity = resolve(next);

    root.dataset.themeShift = "";
    window.clearTimeout(shiftTimer.current);
    shiftTimer.current = window.setTimeout(() => {
      delete root.dataset.themeShift;
    }, 220);

    root.dataset.themeChoice = next;
    root.dataset.theme = polarity;
    paintChrome(next, polarity);
  }, []);

  const select = useCallback(
    (next: ThemeChoice) => {
      setChoice(next);
      apply(next);
      try {
        // "system" is the absence of a preference, so it clears the key rather
        // than storing a third value — that way a reader who has never touched
        // the control and a reader who has chosen Auto are the same reader, and
        // THEME_INIT_SCRIPT has one less branch.
        if (next === "system") localStorage.removeItem(THEME_STORAGE_KEY);
        else localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {
        // Private mode, or storage disabled. The choice still applies for this
        // page; it just will not survive a reload. Failing silently is right —
        // there is nothing the reader could do about it.
      }
    },
    [apply],
  );

  /**
   * Track <html>, rather than read it once on mount.
   *
   * A page may mount this more than once — the landing page carries it in both
   * the nav and the footer. The selected *appearance* of every instance comes
   * from CSS and so is always in step, but `aria-checked` comes from state, and
   * per-instance state would leave the other instances announcing the old
   * choice while showing the new one. Watching the attribute they all key off
   * keeps every copy honest, and it is also what picks up the cross-tab sync
   * below without a second code path.
   */
  useEffect(() => {
    const root = document.documentElement;
    const read = () => {
      const stored = root.dataset.themeChoice;
      if (isThemeChoice(stored)) setChoice(stored);
    };

    read();
    const observer = new MutationObserver(read);
    observer.observe(root, { attributes: true, attributeFilter: ["data-theme-choice"] });
    return () => observer.disconnect();
  }, []);

  /** Another tab changed it. `key === null` is a whole-storage clear. */
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== null && event.key !== THEME_STORAGE_KEY) return;
      apply(isThemeChoice(event.newValue) ? event.newValue : "system");
    };

    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [apply]);

  /** On "system", keep following the OS while the page is open. */
  useEffect(() => {
    if (choice !== "system") return;
    const query = window.matchMedia(LIGHT_QUERY);
    const sync = () => apply("system");
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, [choice, apply]);

  useEffect(() => () => window.clearTimeout(shiftTimer.current), []);

  function onKeyDown(event: React.KeyboardEvent, index: number) {
    const last = THEME_CHOICES.length - 1;
    let next: number | null = null;

    if (event.key === "ArrowRight" || event.key === "ArrowDown") next = index === last ? 0 : index + 1;
    else if (event.key === "ArrowLeft" || event.key === "ArrowUp") next = index === 0 ? last : index - 1;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = last;

    if (next === null) return;
    event.preventDefault();
    select(THEME_CHOICES[next]);
    cells.current[next]?.focus();
  }

  return (
    <div
      role="radiogroup"
      aria-label="Colour scheme"
      className={cx(
        // rounded-1 (2px) and a single 1px rule: §2.6 allows no other border
        // weight, and radius above 4px is a §2.11 ship-blocker.
        //
        // Deliberately NOT `overflow-hidden`. The global :focus-visible ring is
        // `inset 0 0 0 1px sodium-300, 0 0 0 3px sodium-glow` — the second half
        // is outside the box, so clipping the group would eat it. On stock the
        // glow composites to ~1.4:1 and is decorative, but on the dark ground it
        // is most of what makes the ring visible. The cells round their own
        // outer corners instead.
        "theme-toggle inline-flex shrink-0 rounded-1 border border-ink-250",
        className,
      )}
    >
      {THEME_CHOICES.map((value, index) => (
        <button
          key={value}
          ref={(node) => {
            cells.current[index] = node;
          }}
          type="button"
          role="radio"
          // Wrong in the server HTML by construction, right one tick later.
          // See the note above the component.
          suppressHydrationWarning
          aria-checked={choice === value}
          tabIndex={choice === value ? 0 : -1}
          data-theme-cell={value}
          onClick={() => select(value)}
          onKeyDown={(event) => onKeyDown(event, index)}
          className={cx(
            // `t-label` and not `t-micro`: 10px is the tier this system reserves
            // for timestamps and legal, and a control the reader is meant to
            // operate belongs one step up.
            "theme-cell t-label press",
            // 28px is the dense-chrome row height. Touch gets 44px: the control
            // sits in a 44px top bar beside other small targets, so it is the
            // one that would actually get mis-tapped. 48px wide clears 44 too.
            // `touch-manipulation` drops the 300ms double-tap-zoom wait.
            "h-7 min-w-12 touch-manipulation px-1.5 [@media(pointer:coarse)]:h-11",
            "border-ink-250 not-first:border-l",
            // The group is not clipped (see above), so the end cells round
            // themselves or a selected fill squares off the group's corner.
            "first:rounded-l-1 last:rounded-r-1",
            // ink-600, not ink-500: 9.63:1 on void and 6.14:1 on stock, against
            // ink-500's 7.02 and 4.82. Both clear AA, but 11px tracked uppercase
            // is small enough that the extra headroom is worth having, and the
            // selected cell at ink-900 still separates unmistakably.
            "text-ink-600 transition-colors duration-(--dur-instant)",
            "hover:bg-ink-150 hover:text-ink-900",
          )}
        >
          {THEME_LABELS[value]}
        </button>
      ))}
    </div>
  );
}

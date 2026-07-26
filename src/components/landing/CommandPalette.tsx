"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useRef, useState } from "react";

import { Keycap, cx } from "@/components/ui";

/**
 * ⌘K on the marketing page — DESIGN.md §2.8 `00`, pattern 5 from §1.5.
 *
 * A credibility signal legible only to the target audience: this is sold to SEO
 * operators and agency founders, who will try it before they read the headline.
 * It costs a component and it self-selects the reader we want.
 *
 * A native `<dialog>` opened with `showModal()`, so focus trapping, Escape,
 * inertness of the rest of the page and the top layer are the browser's job.
 * Keyboard-initiated, therefore **never animated** (§2.7, rule 6): a palette
 * that fades in is a palette that is late.
 */

interface Action {
  id: string;
  label: string;
  hint: string;
  href: string;
}

const ACTIONS: readonly Action[] = [
  { id: "scan", label: "Run a free check on a domain", hint: "/scan", href: "/scan" },
  { id: "demo", label: "Open the demo dashboard", hint: "/dashboard", href: "/dashboard" },
  { id: "instrument", label: "Jump to the answer instrument", hint: "01", href: "#instrument" },
  { id: "attribution", label: "Jump to the channel decomposition", hint: "03", href: "#attribution" },
  { id: "measure", label: "Jump to what we measure", hint: "04", href: "#measure" },
  { id: "surfaces", label: "Jump to surface coverage", hint: "04", href: "#surfaces" },
  { id: "drift", label: "Jump to the drift referee", hint: "05", href: "#drift" },
  { id: "method", label: "Read the method and the caveats", hint: "07", href: "#method" },
  { id: "score", label: "Read the published score formula", hint: "07", href: "#score" },
  { id: "pricing", label: "Jump to pricing", hint: "08", href: "#pricing" },
  { id: "signin", label: "Sign in", hint: "/login", href: "/login" },
  { id: "trial", label: "Start a trial", hint: "/signup", href: "/signup" },
];

function matches(action: Action, query: string): boolean {
  if (query === "") return true;
  const haystack = `${action.label} ${action.hint}`.toLowerCase();
  return haystack.includes(query.toLowerCase());
}

export default function CommandPalette() {
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [cursor, setCursor] = useState(0);
  const listId = useId();

  const results = ACTIONS.filter((action) => matches(action, query));
  const active = results[Math.min(cursor, Math.max(0, results.length - 1))];

  const close = useCallback(() => {
    dialogRef.current?.close();
    setOpen(false);
  }, []);

  const show = useCallback(() => {
    setQuery("");
    setCursor(0);
    setOpen(true);
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (dialogRef.current?.open) close();
        else show();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [close, show]);

  const go = useCallback(
    (action: Action) => {
      close();
      if (action.href.startsWith("#")) {
        // No smooth scroll: a keyboard-initiated jump should land, not travel.
        window.location.hash = action.href.slice(1);
        return;
      }
      router.push(action.href);
    },
    [close, router],
  );

  const onInputKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (results.length === 0) return;
      const step = event.key === "ArrowDown" ? 1 : -1;
      setCursor((c) => (c + step + results.length) % results.length);
      return;
    }
    if (event.key === "Enter") {
      event.preventDefault();
      if (active) go(active);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={show}
        aria-haspopup="dialog"
        aria-expanded={open}
        className="press hidden cursor-pointer items-center gap-2 text-ink-600 hover:text-ink-900 md:inline-flex"
      >
        <span className="sr-only">Open the command palette</span>
        <Keycap>⌘K</Keycap>
      </button>

      <dialog
        ref={dialogRef}
        className="lp-palette"
        aria-label="Command palette"
        onClose={() => setOpen(false)}
        onClick={(event) => {
          if (event.target === dialogRef.current) close();
        }}
      >
        <div className="w-[min(36rem,92vw)] rounded-2 border border-ink-300 bg-ink-050 shadow-overlay">
          <div className="flex items-center gap-3 border-b border-ink-250 px-4">
            <span aria-hidden className="t-ui text-ink-500">
              &gt;
            </span>
            <input
              ref={inputRef}
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setCursor(0);
              }}
              onKeyDown={onInputKeyDown}
              role="combobox"
              aria-expanded
              aria-controls={listId}
              aria-activedescendant={active ? `${listId}-${active.id}` : undefined}
              aria-autocomplete="list"
              autoComplete="off"
              placeholder="Jump to a section, or run a check"
              aria-label="Search commands"
              className="h-11 w-full bg-transparent t-ui text-ink-900 placeholder:text-ink-500 focus:outline-none"
            />
          </div>

          <ul id={listId} role="listbox" aria-label="Commands" className="max-h-80 overflow-y-auto">
            {results.map((action, i) => {
              const selected = active?.id === action.id;
              return (
                <li key={action.id} role="none">
                  <button
                    type="button"
                    id={`${listId}-${action.id}`}
                    role="option"
                    aria-selected={selected}
                    onClick={() => go(action)}
                    onMouseEnter={() => setCursor(i)}
                    className={cx(
                      "flex h-row-loose w-full cursor-pointer items-center justify-between gap-4 px-4 text-left transition-colors duration-[90ms]",
                      selected ? "bg-ink-200 text-ink-900" : "text-ink-700",
                    )}
                    style={
                      selected
                        ? { boxShadow: "inset 2px 0 0 var(--color-sodium-300)" }
                        : undefined
                    }
                  >
                    <span className="truncate t-ui normal-case">{action.label}</span>
                    <span className="shrink-0 t-micro text-ink-500">{action.hint}</span>
                  </button>
                </li>
              );
            })}
            {results.length === 0 ? (
              <li className="px-4 py-4 t-data-sm text-ink-500">
                Nothing matches that. Escape closes.
              </li>
            ) : null}
          </ul>

          <p className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-ink-250 px-4 py-2 t-micro text-ink-500">
            <span>↑↓ move</span>
            <span>↵ open</span>
            <span>esc close</span>
          </p>
        </div>
      </dialog>
    </>
  );
}

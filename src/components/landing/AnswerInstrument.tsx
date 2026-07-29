"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  Keyline,
  SourceMark,
  TapeCell,
  cx,
  type TapeState,
} from "@/components/ui";
import { SENTIMENT_MULTIPLIER, positionWeight } from "@/lib/scoring";
import { ASSISTANT_BY_ID, type AssistantId } from "@/lib/types";

import {
  DEMO_ALL_BRANDS,
  DEMO_BRAND,
  DEMO_ENGINES,
  DEMO_PROMPTS,
  demoRank,
  type DemoAnswer,
} from "./demo-answers";

/**
 * The Answer Instrument — the hero, and the whole page.
 *
 * WHAT CHANGED, AND WHY
 *
 * This panel used to show a prompt, a list of brand names, and an arithmetic
 * footer. It occupied 560px of the most valuable space on the site and roughly
 * 60% of it was empty, because a list of two or three short words does not fill
 * a panel. The most important object on the page was mostly background.
 *
 * It now leads with the ANSWER, as prose, with the brand names marked in place.
 *
 * That is the right call for three reasons that all point the same way:
 *
 *   1. It is the actual artifact. A buyer did not see a share-of-voice
 *      percentage; they read a paragraph, and either their name was in it or it
 *      was not. Everything else this product computes is derived from that
 *      paragraph. Leading with the derived number and hiding the source is the
 *      same mistake the rest of the category makes.
 *
 *   2. It is the thing a competitor cannot screenshot. The category measures by
 *      sampling and reports aggregates; showing the recorded text is only
 *      available to someone who kept it.
 *
 *   3. It reads instantly. You do not have to be taught how to read a sentence.
 *      The old panel needed a legend before its three-state tape meant anything.
 *
 * The serif is correct here and it is the clearest case in the whole system:
 * these are sentences a model wrote, not measurements. Mono carries the
 * identifiers, the values and the arithmetic; Newsreader carries the answer.
 *
 * Three things keep it honest, unchanged from before:
 *
 *   1. It is labelled MODELLED in the header, and every brand in it — including
 *      the tracked one — is invented. The safest form of a simulation is one
 *      whose subject does not exist.
 *   2. The arithmetic is computed with `positionWeight` and
 *      `SENTIMENT_MULTIPLIER`, the same functions the scoring engine runs, so
 *      the hero cannot quietly disagree with the formula published at /#score.
 *   3. Absence renders as an empty cell and the word ABSENT, never red, never a
 *      zero. "Not mentioned" is the product's most important reading and it is
 *      not an error state.
 */

const STEP_MS = 2600;

function tapeState(answer: DemoAnswer): TapeState {
  if (demoRank(answer) === null) return "absent";
  return answer.cited ? "cited" : "mentioned";
}

const TAPE_WORD: Record<TapeState, string> = {
  cited: "cited",
  mentioned: "named, not cited",
  absent: "absent",
};

/**
 * Split an answer into text and brand mentions.
 *
 * Matching against the brand list rather than storing offsets is what keeps the
 * marked-up excerpt and the rank list from drifting: a name the rank list does
 * not know about simply renders unmarked, instead of a wrong ordinal appearing
 * next to the right sentence. tests/demo-answers.test.ts asserts the invariant
 * from the other side.
 */
function markBrands(
  excerpt: string,
  ranked: readonly string[],
): { text: string; brand: string | null }[] {
  const names = [...new Set([...ranked, ...DEMO_ALL_BRANDS])].sort(
    (a, b) => b.length - a.length,
  );
  const pattern = new RegExp(`\\b(${names.join("|")})\\b`, "g");

  const parts: { text: string; brand: string | null }[] = [];
  let at = 0;

  for (const match of excerpt.matchAll(pattern)) {
    const index = match.index ?? 0;
    if (index > at) parts.push({ text: excerpt.slice(at, index), brand: null });
    parts.push({ text: match[0], brand: match[0] });
    at = index + match[0].length;
  }
  if (at < excerpt.length) parts.push({ text: excerpt.slice(at), brand: null });

  return parts;
}

export default function AnswerInstrument() {
  const [engine, setEngine] = useState<AssistantId>("chatgpt");
  const [at, setAt] = useState(0);
  const [paused, setPaused] = useState(false);
  const [motion, setMotion] = useState(true);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => setMotion(!query.matches);
    apply();
    query.addEventListener("change", apply);
    return () => query.removeEventListener("change", apply);
  }, []);

  // The panel advances on its own so the contrast between prompt 01 and prompt
  // 02 lands without the reader doing anything. It stops on hover and on focus,
  // and it never advances for a reader who asked for stillness.
  useEffect(() => {
    if (!motion || paused) return;
    const id = window.setInterval(
      () => setAt((i) => (i + 1) % DEMO_PROMPTS.length),
      STEP_MS,
    );
    return () => window.clearInterval(id);
  }, [motion, paused]);

  const selectEngine = useCallback((next: AssistantId) => setEngine(next), []);

  const onTabKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (step === 0) return;
    event.preventDefault();
    const i = DEMO_ENGINES.indexOf(engine);
    const next = DEMO_ENGINES[(i + step + DEMO_ENGINES.length) % DEMO_ENGINES.length];
    selectEngine(next);
    tabRefs.current[DEMO_ENGINES.indexOf(next)]?.focus();
  };

  const current = DEMO_PROMPTS[at];
  const answer = current.answers[engine];
  const assistant = ASSISTANT_BY_ID[engine];

  const rank = demoRank(answer);
  const position = positionWeight(rank);
  const sentiment = rank === null ? 0 : SENTIMENT_MULTIPLIER[answer.sentiment];
  const points = assistant.weight * position * sentiment * 100;
  const possible = assistant.weight * 100;

  const parts = useMemo(
    () => markBrands(answer.excerpt, answer.brands),
    [answer],
  );

  return (
    <div
      className="instrument raised spot overflow-hidden rounded-3 border border-ink-250 bg-ink-050"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
    >
      {/* Header. Engine on the left, provenance on the right, always. */}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-ink-250 bg-ink-100 px-3 py-2">
        <div role="tablist" aria-label="Assistant" className="flex items-center gap-1">
          {DEMO_ENGINES.map((id, i) => {
            const active = id === engine;
            return (
              <button
                key={id}
                ref={(el) => {
                  tabRefs.current[i] = el;
                }}
                type="button"
                role="tab"
                id={`instrument-tab-${id}`}
                aria-selected={active}
                aria-controls="instrument-panel"
                tabIndex={active ? 0 : -1}
                onClick={() => selectEngine(id)}
                onKeyDown={onTabKeyDown}
                className={cx(
                  "press flex cursor-pointer items-center gap-1.5 rounded-1 border px-2 py-1 t-ui uppercase",
                  active
                    ? "border-ink-300 bg-ink-200 text-ink-900"
                    : "border-transparent text-ink-600 hover:text-ink-900",
                )}
              >
                <Keyline assistant={id} className={active ? undefined : "opacity-50"} />
                {ASSISTANT_BY_ID[id].label}
              </button>
            );
          })}
        </div>
        <SourceMark measured={false}>Modelled · demo workspace</SourceMark>
      </div>

      <div id="instrument-panel" role="tabpanel" aria-labelledby={`instrument-tab-${engine}`}>
        {/* The question. Mono, because it is an identifier the scanner runs. */}
        <div className="border-b border-ink-250 px-5 py-3">
          <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="t-label text-ink-500">The buyer asks</span>
            <span className="tnum t-micro text-ink-500">
              {String(at + 1).padStart(2, "0")} / {DEMO_PROMPTS.length} ·{" "}
              {current.intent}
            </span>
          </p>
          <p className="mt-2 t-prose-sm text-ink-800">
            <span aria-hidden className="text-ink-500">
              {"> "}
            </span>
            {current.text}
          </p>
        </div>

        {/* THE ANSWER. The artifact this whole product is built on, and the one
          * thing the category never shows you. Set in the serif because a model
          * wrote it — it is a sentence, not a measurement.
          *
          * `min-h` reserves the tallest excerpt in the set so the panel never
          * resizes as it cycles. A hero that reflows every 2.6s is worse than a
          * hero that is slightly too tall. */}
        <div className="px-5 py-5">
          <p className="t-label text-ink-500">
            {assistant.label} answered
          </p>
          <blockquote className="mt-3 min-h-[7.5rem] border-l-2 border-ink-300 pl-4">
            <p key={`${current.id}-${engine}`} className="animate-rise t-stand text-ink-700">
              {parts.map((part, i) =>
                part.brand === null ? (
                  <span key={i}>{part.text}</span>
                ) : part.brand === DEMO_BRAND ? (
                  // Your brand. The one place Sodium appears in running text,
                  // and the reason the eye lands here first.
                  <mark
                    key={i}
                    className="bg-sodium-tint-strong px-0.5 font-semibold text-sodium-200"
                  >
                    {part.text}
                  </mark>
                ) : (
                  // A rival. Marked, but in ink — it is information, not brand.
                  <span
                    key={i}
                    className="text-ink-900 underline decoration-ink-400 decoration-1 underline-offset-[3px]"
                  >
                    {part.text}
                  </span>
                ),
              )}
            </p>
          </blockquote>
        </div>

        {/* The reading. Where the brand landed, and the six-prompt tape. */}
        <div className="grid grid-cols-1 gap-px bg-ink-250 sm:grid-cols-[auto_minmax(0,1fr)]">
          <div className="flex items-center gap-4 bg-ink-050 px-5 py-3">
            <div>
              <p className="t-label text-ink-500">{DEMO_BRAND}</p>
              <p className="mt-1.5 flex items-baseline gap-2">
                {rank === null ? (
                  <>
                    <span className="t-metric-md text-ink-500">—</span>
                    <span className="t-label text-proof-300">Absent</span>
                  </>
                ) : (
                  <>
                    <span className="tnum t-metric-md text-ink-900">#{rank}</span>
                    <span className="t-label text-ink-600">
                      {answer.cited ? "Cited" : "Named"}
                    </span>
                  </>
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2 bg-ink-050 px-5 py-3">
            <p className="t-label text-ink-500">Prompt set · {DEMO_PROMPTS.length}</p>
            <div className="flex items-center gap-1">
              {DEMO_PROMPTS.map((p, i) => {
                const state = tapeState(p.answers[engine]);
                const active = i === at;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setAt(i)}
                    aria-current={active ? "true" : undefined}
                    aria-label={`Prompt ${i + 1}: ${p.text} — ${TAPE_WORD[state]}`}
                    className={cx(
                      "press flex h-7 w-5 cursor-pointer items-center justify-center border-b-2",
                      active
                        ? "border-sodium-300"
                        : "border-transparent hover:border-ink-400",
                    )}
                  >
                    <TapeCell state={state} />
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* The arithmetic, in the open. Same functions as the scoring engine. */}
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 border-t border-ink-250 px-5 py-3">
          <p className="tnum t-data-sm text-ink-600">
            w {assistant.weight.toFixed(2)} × pos {position.toFixed(2)} × sent{" "}
            {rank === null ? "0.00" : sentiment.toFixed(2)} ={" "}
            <span className="t-metric-sm text-ink-900">{points.toFixed(1)}</span>{" "}
            of a possible {possible.toFixed(1)}
          </p>
          <p className="t-micro text-proof-300">1 run · no interval</p>
        </div>
      </div>

      <p aria-live="polite" className="sr-only">
        {rank === null
          ? `${assistant.label} answered “${current.text}” and did not name ${DEMO_BRAND}.`
          : `${assistant.label} answered “${current.text}” and named ${DEMO_BRAND} at position ${rank}.`}
      </p>
    </div>
  );
}

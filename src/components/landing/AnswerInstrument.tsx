"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import {
  AbsentCell,
  Keyline,
  SourceMark,
  TapeCell,
  cx,
  type TapeState,
} from "@/components/ui";
import { SENTIMENT_MULTIPLIER, positionWeight } from "@/lib/scoring";
import { ASSISTANT_BY_ID, type AssistantId } from "@/lib/types";

import {
  DEMO_BRAND,
  DEMO_ENGINES,
  DEMO_MAX_BRANDS,
  DEMO_PROMPTS,
  demoRank,
  type DemoAnswer,
} from "./demo-answers";

/**
 * The Answer Instrument — DESIGN.md §2.8 `01`.
 *
 * It replays what a buyer actually sees: one question, one answer, a handful of
 * brands named in order. On `p1` the tracked brand is first; on `p2`, a
 * question the same buyer asks the same week, it is not named at all. That
 * contrast is the pitch, so it is the largest object on the page and it is
 * running before the reader has finished the headline.
 *
 * Three things keep it honest:
 *
 *   1. It is labelled MODELLED, in the header, in the system's hatched
 *      provenance mark rather than in a footnote. The workspace and every
 *      brand in it are invented.
 *   2. The arithmetic under the answer is computed with `positionWeight` and
 *      `SENTIMENT_MULTIPLIER` — the same functions the scoring engine runs — so
 *      the hero cannot quietly disagree with the formula published at /#score.
 *   3. Absence renders as an empty hairline cell and the word ABSENT, never as
 *      red, never as a zero. "Not mentioned" is the product's most important
 *      reading and it is not an error state.
 */

const STEP_MS = 300;
const HOLD_TICKS = 7;

interface Play {
  prompt: number;
  revealed: number;
  hold: number;
}

const START: Play = { prompt: 0, revealed: 0, hold: 0 };

function tapeState(answer: DemoAnswer): TapeState {
  if (demoRank(answer) === null) return "absent";
  return answer.cited ? "cited" : "mentioned";
}

const TAPE_WORD: Record<TapeState, string> = {
  cited: "cited",
  mentioned: "named, not cited",
  absent: "absent",
};

export default function AnswerInstrument() {
  const [engine, setEngine] = useState<AssistantId>("chatgpt");
  const [play, setPlay] = useState<Play>(START);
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

  // Stillness was asked for: show the finished answer and stop cycling.
  useEffect(() => {
    if (motion) return;
    setPlay((s) => ({ ...s, revealed: DEMO_MAX_BRANDS, hold: 0 }));
  }, [motion]);

  useEffect(() => {
    if (!motion || paused) return;
    const id = window.setInterval(() => {
      setPlay((s) => {
        const count = DEMO_PROMPTS[s.prompt].answers[engine].brands.length;
        if (s.revealed < count) return { ...s, revealed: s.revealed + 1 };
        if (s.hold < HOLD_TICKS) return { ...s, hold: s.hold + 1 };
        return { prompt: (s.prompt + 1) % DEMO_PROMPTS.length, revealed: 0, hold: 0 };
      });
    }, STEP_MS);
    return () => window.clearInterval(id);
  }, [motion, paused, engine]);

  const restart = useCallback(
    (next?: number) => {
      setPlay((s) => ({
        prompt: next ?? s.prompt,
        revealed: motion ? 0 : DEMO_MAX_BRANDS,
        hold: 0,
      }));
    },
    [motion],
  );

  const selectEngine = useCallback(
    (next: AssistantId) => {
      setEngine(next);
      // Same question, different assistant. Re-stream, so the difference lands.
      restart();
    },
    [restart],
  );

  const onTabKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (step === 0) return;
    event.preventDefault();
    const at = DEMO_ENGINES.indexOf(engine);
    const next = DEMO_ENGINES[(at + step + DEMO_ENGINES.length) % DEMO_ENGINES.length];
    selectEngine(next);
    tabRefs.current[DEMO_ENGINES.indexOf(next)]?.focus();
  };

  const current = DEMO_PROMPTS[play.prompt];
  const answer = current.answers[engine];
  const assistant = ASSISTANT_BY_ID[engine];
  const shown = Math.min(play.revealed, answer.brands.length);
  const complete = shown >= answer.brands.length;

  const rank = demoRank(answer);
  const position = positionWeight(rank);
  const sentiment = rank === null ? 0 : SENTIMENT_MULTIPLIER[answer.sentiment];
  const points = assistant.weight * position * sentiment * 100;
  const possible = assistant.weight * 100;

  return (
    <div
      className="rounded-0 border border-ink-250 bg-ink-050"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
    >
      {/* Header strip. Engine on the left, provenance on the right, always. */}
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
        {/* The prompt set, as tape. Six questions, three states, one glance. */}
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b border-ink-250 px-4 py-3">
          <p className="t-label text-ink-600">
            Prompt set · {DEMO_PROMPTS.length} tracked
          </p>
          <div className="flex items-center gap-1">
            {DEMO_PROMPTS.map((p, i) => {
              const state = tapeState(p.answers[engine]);
              const active = i === play.prompt;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => restart(i)}
                  aria-current={active ? "true" : undefined}
                  aria-label={`Prompt ${i + 1}: ${p.text} — ${TAPE_WORD[state]}`}
                  className={cx(
                    "press flex h-8 w-6 cursor-pointer items-center justify-center border-b",
                    active ? "border-sodium-300" : "border-transparent hover:border-ink-400",
                  )}
                >
                  <TapeCell state={state} />
                </button>
              );
            })}
          </div>
        </div>

        {/* The question. Mono, because it is an identifier the scanner runs, not prose. */}
        <div className="px-4 pt-4">
          <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1 t-label text-ink-600">
            <span className="tnum">
              {String(play.prompt + 1).padStart(2, "0")} / {DEMO_PROMPTS.length}
            </span>
            <span>{current.intent}</span>
          </p>
          <p className="mt-2 t-data text-ink-900">
            <span aria-hidden className="text-ink-500">
              {"> "}
            </span>
            {current.text}
          </p>
        </div>

        {/* The answer, in the order the model named it. */}
        <div className="px-4 pt-5">
          <p className="t-label text-ink-600">Brands named, in order</p>
          <ol
            className="mt-2"
            style={{ minHeight: `${DEMO_MAX_BRANDS * 28}px` }}
          >
            {answer.brands.slice(0, shown).map((name, i) => {
              const isBrand = name === DEMO_BRAND;
              return (
                <li
                  key={`${current.id}-${engine}-${name}`}
                  className="animate-rise flex h-7 items-center gap-3 border-b border-ink-250 last:border-b-0"
                >
                  <span className="tnum w-5 t-data-sm text-ink-500">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <span className={isBrand ? "t-data text-sodium-300" : "t-data text-ink-600"}>
                    {name}
                  </span>
                  {isBrand ? (
                    <span className="tnum ml-auto t-metric-sm text-ink-800">#{i + 1}</span>
                  ) : null}
                </li>
              );
            })}

            {/* Absence is a reading, not an error. An empty cell and a word. */}
            {complete && rank === null ? (
              <li className="animate-rise flex h-7 items-center gap-3 border-t border-ink-250">
                <span className="flex w-5 justify-start">
                  <AbsentCell />
                </span>
                <span className="t-data text-ink-700">{DEMO_BRAND}</span>
                <span className="ml-auto t-label text-ink-600">Absent</span>
              </li>
            ) : null}

            {!complete ? (
              <li aria-hidden className="flex h-7 items-center gap-3">
                <span className="w-5" />
                <span className="block h-3.5 w-1.5 bg-ink-400" />
              </li>
            ) : null}
          </ol>
        </div>

        {/* The arithmetic, in the open. Same functions as the scoring engine. */}
        <div className="mt-4 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 border-t border-ink-250 px-4 py-3">
          <p className="tnum t-data-sm text-ink-600">
            w {assistant.weight.toFixed(2)} × pos {position.toFixed(2)} × sent{" "}
            {rank === null ? "0.00" : sentiment.toFixed(2)} ={" "}
            <span className="t-metric-sm text-ink-800">{points.toFixed(1)}</span>{" "}
            of a possible {possible.toFixed(1)}
          </p>
          <p className="t-micro text-ink-600">1 run · no interval from a single run</p>
        </div>
      </div>

      <p aria-live="polite" className="sr-only">
        {complete
          ? rank === null
            ? `${ASSISTANT_BY_ID[engine].label} answered “${current.text}” and did not name ${DEMO_BRAND}.`
            : `${ASSISTANT_BY_ID[engine].label} answered “${current.text}” and named ${DEMO_BRAND} at position ${rank}.`
          : "Answer streaming."}
      </p>
    </div>
  );
}

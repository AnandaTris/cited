import { Annotation, Eyebrow, SourceMark, SERIES_VAR } from "@/components/ui";

/**
 * The drift referee — DESIGN.md §2.8 `05`.
 *
 * Pattern 3: one artifact that persists and accretes through scroll, rather
 * than N independent reveals. The chart sticks; three layers arrive on it while
 * the copy beside it changes.
 *
 * The copy never animates. Text appears at full opacity, immediately, always —
 * scroll-triggered fade-up on prose is the single loudest tell in DESIGN.md
 * §1.6, and the whole reason this section can afford motion is that the thing
 * moving is the instrument, not the argument.
 *
 * The italic Newsreader in the annotation lane is the only italic serif on the
 * page. That reservation is the entire justification for putting a serif in a
 * data product: it is the voice of the referee, and it is visually incapable of
 * being mistaken for a measurement.
 *
 * The series are illustrative. The panel says so, in the same hatched mark the
 * dashboard uses for modelled runs.
 */

// ---------------------------------------------------------------------------
// Geometry. Fixed viewBox, stretched by CSS; every number below is a constant,
// so the server and the client render byte-identical markup.
// ---------------------------------------------------------------------------

const W = 1000;
const H = 280;
const PAD = { top: 18, right: 16, bottom: 30, left: 40 } as const;
const PLOT_W = W - PAD.left - PAD.right;
const PLOT_H = H - PAD.top - PAD.bottom;
/* The plotted domain, tightened. It used to be 20-80 against data that runs
 * 38-78 before the interval and 30-76 after it, so a fifth of the plot was
 * permanently empty above the highest line — which on a 300px chart is 60px of
 * nothing at the exact point the eye lands. 28-82 keeps a little headroom for
 * the interval envelope without reserving space no series ever reaches. */
const MIN = 28;
const MAX = 82;

const BRAND = [
  52, 54, 51, 55, 58, 57, 60, 59, 62, 61, 59, 63, 66, 64, 41, 43, 40, 44, 46, 45, 47, 49, 52, 50,
];
const CI = [7, 7, 8, 7, 6, 7, 6, 7, 6, 6, 7, 6, 6, 7, 9, 9, 10, 9, 8, 8, 7, 7, 6, 7];

const RIVALS: { id: "chatgpt" | "perplexity" | "gemini"; label: string; values: number[] }[] = [
  {
    id: "chatgpt",
    label: "Kestrel",
    values: [
      61, 60, 63, 62, 64, 66, 65, 67, 66, 68, 67, 69, 70, 71, 73, 72, 74, 73, 75, 74, 76, 75, 77,
      78,
    ],
  },
  {
    id: "perplexity",
    label: "Parity",
    values: [
      38, 40, 39, 42, 41, 43, 42, 44, 46, 45, 47, 46, 48, 47, 49, 51, 50, 52, 51, 53, 52, 54, 53,
      55,
    ],
  },
  {
    id: "gemini",
    label: "Basalt",
    values: [
      44, 43, 45, 44, 46, 45, 44, 46, 45, 47, 46, 45, 47, 46, 48, 47, 49, 48, 47, 49, 48, 50, 49,
      51,
    ],
  },
];

const N = BRAND.length;

function x(i: number): number {
  return PAD.left + (i / (N - 1)) * PLOT_W;
}

function y(value: number): number {
  const clamped = Math.min(MAX, Math.max(MIN, value));
  return PAD.top + (1 - (clamped - MIN) / (MAX - MIN)) * PLOT_H;
}

function line(values: readonly number[]): string {
  return values.map((v, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(" ");
}

/** Upper edge forward, lower edge back. One closed path, no fill. */
const BAND = (() => {
  const upper = BRAND.map((v, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)} ${y(v + CI[i]).toFixed(1)}`);
  const lower = BRAND.map((v, i) => `L${x(N - 1 - i).toFixed(1)} ${y(BRAND[N - 1 - i] - CI[N - 1 - i]).toFixed(1)}`)
    .slice(1);
  return [...upper, ...lower, "Z"].join(" ");
})();

const GRID = [30, 45, 60, 75];

interface Mark {
  index: number;
  date: string;
  note: string;
}

const MARKS: readonly Mark[] = [
  {
    index: 6,
    date: "02 Jun",
    note: "A rival published a comparison page. Three of the six tracked prompts now cite it as their source, and the shift shows up before any ranking tool would.",
  },
  {
    index: 14,
    date: "14 Jul",
    note: "The assistant's retrieval index refreshed. The cited set moved 31%. Nothing on the client's site changed, and no one on the client's team did anything wrong.",
  },
  {
    index: 19,
    date: "22 Jul",
    note: "The drop has now held for eight runs, outside the interval. That is the difference between a real loss and a sampling artefact, and it is the only point on this line worth a meeting.",
  },
];

// ---------------------------------------------------------------------------

const STATES = [
  {
    eyebrow: "State 01 · the line",
    body: "Every vendor in this category shows you this line and lets you assume the movement is your fault. It is the most profitable ambiguity in the market.",
  },
  {
    eyebrow: "State 02 · the interval",
    body: "SparkToro asked 2,961 prompts and found two identical ones return the same brand list under 1 time in 100. A line without an interval around it is not evidence, it is weather.",
  },
  {
    eyebrow: "State 03 · the annotation",
    body: "So the interval is drawn first, and then the movement gets a name and a date. Saying “this was not you” is commercially impossible for a vendor whose product is the line.",
  },
];

export default function DriftReferee() {
  return (
    <div className="lp-drift grid grid-cols-1 gap-8 md:grid-cols-[minmax(0,1fr)_18rem] md:gap-gutter">
      <div className="self-start md:sticky md:top-[calc(var(--spacing-topbar)+1.5rem)]">
        <figure className="instrument m-0 rounded-0 border border-ink-250 bg-ink-050">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-ink-250 bg-ink-100 px-4 py-2">
            <p className="t-label text-ink-600">Visibility rate · 24 runs · 95% interval</p>
            <SourceMark measured={false}>Illustration</SourceMark>
          </div>

          <svg
            viewBox={`0 0 ${W} ${H}`}
            className="block w-full"
            style={{ height: "clamp(200px, 30vw, 300px)" }}
            role="img"
            aria-label="A visibility line that rises from 52 to 66, drops sharply to 41 at run 15, and recovers to 50, plotted against three competitor lines and a widening 95% interval. Three points are annotated; the annotations are written out below the chart."
          >
            {GRID.map((value) => (
              <g key={value}>
                <line
                  x1={PAD.left}
                  x2={W - PAD.right}
                  y1={y(value)}
                  y2={y(value)}
                  stroke="var(--color-ink-300)"
                  strokeWidth="1"
                  opacity="0.35"
                />
                <text
                  x={PAD.left - 8}
                  y={y(value) + 4}
                  textAnchor="end"
                  className="t-data-sm tnum"
                  fill="var(--color-ink-500)"
                >
                  {value}
                </text>
              </g>
            ))}

            {/* Baseline. 1px, ink-400, the only rule that is not a gridline. */}
            <line
              x1={PAD.left}
              x2={W - PAD.right}
              y1={PAD.top + PLOT_H}
              y2={PAD.top + PLOT_H}
              stroke="var(--color-ink-400)"
              strokeWidth="1"
            />

            {/* Run indices. The x axis is runs, not dates: the interval is a
              * function of how many times we asked, and that has to be legible. */}
            {[0, 7, 15, 23].map((i) => (
              <text
                key={i}
                x={x(i)}
                y={PAD.top + PLOT_H + 18}
                textAnchor={i === 0 ? "start" : i === N - 1 ? "end" : "middle"}
                className="t-micro tnum"
                fill="var(--color-ink-500)"
              >
                run {String(i + 1).padStart(2, "0")}
              </text>
            ))}

            {/* Competitors: 1px, tuned hues, no fills and no dots. */}
            {RIVALS.map((rival) => (
              <path
                key={rival.id}
                d={line(rival.values)}
                fill="none"
                stroke={SERIES_VAR[rival.id]}
                strokeWidth="1"
                strokeLinejoin="round"
                opacity="0.7"
              />
            ))}

            {/* State 02 — the interval. A dashed envelope, never a shaded area. */}
            <path
              className="lp-drift-band"
              d={BAND}
              fill="none"
              stroke="var(--color-sodium-500)"
              strokeWidth="1"
              strokeDasharray="3 4"
            />

            {/* The brand. Sodium, 2px, drawn once on first view. */}
            <path
              className="lp-drift-line"
              d={line(BRAND)}
              fill="none"
              stroke="var(--color-sodium-300)"
              strokeWidth="2"
              strokeLinejoin="round"
              strokeLinecap="round"
              style={{ "--dash": 1400 } as React.CSSProperties}
            />

            {/* State 03 — the annotations. Stems drop from the top rule. */}
            <g className="lp-drift-annot">
              {MARKS.map((mark, i) => (
                <g key={mark.date}>
                  <line
                    x1={x(mark.index)}
                    x2={x(mark.index)}
                    y1={PAD.top}
                    y2={y(BRAND[mark.index])}
                    stroke="var(--color-sodium-500)"
                    strokeWidth="1"
                  />
                  <rect
                    x={x(mark.index) - 2.5}
                    y={y(BRAND[mark.index]) - 2.5}
                    width="5"
                    height="5"
                    fill="var(--color-sodium-300)"
                  />
                  <text
                    x={x(mark.index) + 6}
                    y={PAD.top + 9}
                    className="t-micro tnum"
                    fill="var(--color-ink-600)"
                  >
                    {String(i + 1).padStart(2, "0")}
                  </text>
                </g>
              ))}
            </g>
          </svg>

          {/* Legend. 8x2 keylines, and the accent belongs to the brand alone. */}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-ink-250 px-4 py-2">
            <span className="flex items-center gap-2">
              <span
                aria-hidden
                className="block h-0.5 w-3 bg-sodium-300"
              />
              <span className="t-label text-ink-600">Your brand</span>
            </span>
            {RIVALS.map((rival) => (
              <span key={rival.id} className="flex items-center gap-2">
                <span
                  aria-hidden
                  className="block h-0.5 w-3"
                  style={{ background: SERIES_VAR[rival.id] }}
                />
                <span className="t-label text-ink-600">{rival.label}</span>
              </span>
            ))}
          </div>

          {/* The annotation lane. Below the axis, never floated over the plot:
            * its own lane is what makes it read as an editorial layer rather
            * than a tooltip.
            *
            * THE LANE IS NOT ANIMATED, and that is a correction. It used to
            * carry `lp-drift-annot`, the same clip-path reveal as the stems on
            * the plot, which meant that on any browser with scroll timelines the
            * lane rendered as a 240px empty box until the reader reached 60% of
            * the section. The comment that used to sit here claimed the reserved
            * space would "read as an empty instrument lane rather than as a
            * panel that failed to render". It did not — it read as broken.
            *
            * It also broke the system's own rule. Scroll-triggered reveals are
            * banned on text here, precisely because a paragraph that is not
            * there yet is indistinguishable from a paragraph that is missing.
            * The lane is text. Only the marks on the plot animate now. */}
          <figcaption className="border-t border-ink-250">
            <p className="border-b border-ink-250 px-4 py-2 t-label text-ink-600">
              Annotation lane · {MARKS.length} events · written by the referee
            </p>
            <ol>
              {MARKS.map((mark, i) => (
                <li
                  key={mark.date}
                  className="flex gap-4 border-b border-ink-250 px-4 py-3 last:border-b-0"
                >
                  <span className="flex shrink-0 items-start gap-2 pt-1">
                    <span aria-hidden className="mt-1.5 block h-1.5 w-1.5 bg-sodium-300" />
                    <span className="tnum t-micro text-ink-600">
                      {String(i + 1).padStart(2, "0")} · {mark.date}
                    </span>
                  </span>
                  <Annotation className="min-w-0">{mark.note}</Annotation>
                </li>
              ))}
            </ol>
          </figcaption>
        </figure>
      </div>

      {/* Three states. Full opacity, immediately, no exceptions.
        *
        * 46vh per state, not 62. The taller value gave the copy column roughly
        * 190vh against a chart that stops being interesting after the third
        * annotation lands, which left a column of empty space beside the sticky
        * panel for most of the scroll. The scroll distance still has to be long
        * enough for the three reveals to read as sequential rather than
        * simultaneous; 46vh is the shortest value that holds that. */}
      <div className="flex flex-col gap-10 md:gap-0">
        {STATES.map((state, i) => (
          <div
            key={state.eyebrow}
            className="flex flex-col justify-center md:min-h-[46vh]"
          >
            <Eyebrow className="flex items-center gap-2 text-ink-600">
              <span
                aria-hidden
                className="block h-1.5 w-1.5 shrink-0 bg-sodium-300"
                style={{ opacity: 1 - i * 0.28 }}
              />
              {state.eyebrow}
            </Eyebrow>
            <p className="prose mt-3 text-ink-700">{state.body}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

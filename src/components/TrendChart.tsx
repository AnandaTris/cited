"use client";

import { useCallback, useId, useMemo, useRef, useState } from "react";

import { fmtDate, fmtDateLong, fmtPct, fmtScore } from "@/lib/format";
import type { TrendPoint } from "@/lib/scoring";

/**
 * Visibility over time.
 *
 * Hand-rolled SVG rather than a chart library: the whole chart is two paths and
 * a cursor, and shipping a charting dependency for that would cost more bytes
 * than the rest of the dashboard combined.
 *
 * Art direction is DESIGN.md §2.9 / §05:
 *   - Score is the brand series, so it is Sodium and 2px. Presence is context,
 *     so it is a 1px dashed ink rule behind it. Brand and value never collide:
 *     the up/down semantics on this page are cool, the accent is warm, and no
 *     mark here is ever coloured to mean "good".
 *   - No fills, no gradients, no area shading. A gradient under a line is the
 *     loudest AI-slop tell in the deck, and the area under this particular
 *     line is not a quantity anybody computed.
 *   - Gridlines are the ink-250 hairline; only the zero line steps up to
 *     ink-400, so the axis reads as a rule and the grid reads as paper.
 *   - The cursor is the panel's one active element, which is the only licence
 *     Sodium has here beyond the brand series: a 1px sodium-500 stem with a
 *     sodium-300 ring at the sampled point.
 *
 * Geometry is computed in a fixed viewBox and stretched by CSS, so the pointer
 * maths only ever deals with a 0..1 fraction of the width.
 *
 * The chart takes focus and the arrow keys walk the series, so the readout is
 * reachable without a pointer; the readout itself is a live region, which is
 * how the numbers reach a screen reader without ninety labelled marks inside
 * the SVG.
 */

const W = 1000;
const H = 300;
const PAD = { top: 20, right: 20, bottom: 32, left: 44 } as const;
const PLOT_W = W - PAD.left - PAD.right;
const PLOT_H = H - PAD.top - PAD.bottom;

export default function TrendChart({ points }: { points: TrendPoint[] }) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [cursor, setCursor] = useState<number | null>(null);
  const readoutId = useId();

  const geometry = useMemo(() => build(points), [points]);

  const onPointerMove = useCallback(
    (event: React.PointerEvent<SVGSVGElement>) => {
      const svg = svgRef.current;
      if (!svg || points.length === 0) return;
      const box = svg.getBoundingClientRect();
      if (box.width === 0) return;

      // Map client x → plot fraction → nearest sample index.
      const fraction = (event.clientX - box.left) / box.width;
      const plotX = fraction * W;
      const t = (plotX - PAD.left) / PLOT_W;
      const index = Math.round(t * (points.length - 1));
      setCursor(Math.min(points.length - 1, Math.max(0, index)));
    },
    [points.length],
  );

  const clear = useCallback(() => setCursor(null), []);

  const onKeyDown = useCallback(
    (event: React.KeyboardEvent<SVGSVGElement>) => {
      if (points.length === 0) return;
      const last = points.length - 1;
      const current = cursor ?? last;

      let next: number | null = null;
      if (event.key === "ArrowLeft") next = Math.max(0, current - 1);
      else if (event.key === "ArrowRight") next = Math.min(last, current + 1);
      else if (event.key === "Home") next = 0;
      else if (event.key === "End") next = last;
      else if (event.key === "Escape") {
        setCursor(null);
        return;
      }

      if (next === null) return;
      event.preventDefault();
      setCursor(next);
    },
    [cursor, points.length],
  );

  if (points.length === 0) {
    return (
      <div className="px-5 py-6">
        <p className="t-label text-ink-500">No scans in this window</p>
        <p className="mt-2 t-prose-sm text-ink-600">
          The line starts at the first completed scan. Nothing is drawn across a
          window with no runs in it.
        </p>
      </div>
    );
  }

  const active = cursor ?? points.length - 1;
  const activePoint = points[active];
  const activeX = geometry.x(active);

  return (
    <div className="relative">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        className="w-full touch-none select-none"
        style={{ height: "clamp(220px, 30vw, 300px)" }}
        role="img"
        tabIndex={0}
        aria-describedby={readoutId}
        aria-label={`Visibility score over ${points.length} days, from ${fmtScore(
          points[0].score,
        )} on ${fmtDateLong(points[0].date)} to ${fmtScore(
          points[points.length - 1].score,
        )} on ${fmtDateLong(
          points[points.length - 1].date,
        )}. Use the arrow keys to read a single day.`}
        onPointerMove={onPointerMove}
        onPointerLeave={clear}
        onPointerCancel={clear}
        onKeyDown={onKeyDown}
      >
        {/* Gridlines. Hairline everywhere; the zero line steps up to ink-400,
            which is the only axis rule this chart needs. */}
        {geometry.ticks.map((tick) => (
          <g key={tick.value}>
            <line
              x1={PAD.left}
              x2={W - PAD.right}
              y1={tick.y}
              y2={tick.y}
              stroke={
                tick.value === 0 ? "var(--color-ink-400)" : "var(--color-ink-250)"
              }
              strokeWidth={1}
            />
            <text
              x={PAD.left - 12}
              y={tick.y + 3.5}
              textAnchor="end"
              className="tnum"
              fill="var(--color-ink-500)"
              fontSize={10}
              letterSpacing="0.06em"
            >
              {tick.value}
            </text>
          </g>
        ))}

        {geometry.dateTicks.map((tick) => (
          <text
            key={tick.index}
            x={geometry.x(tick.index)}
            y={H - 12}
            textAnchor={tick.anchor}
            className="tnum"
            fill="var(--color-ink-500)"
            fontSize={10}
            letterSpacing="0.06em"
          >
            {fmtDate(points[tick.index].date).toUpperCase()}
          </text>
        ))}

        {/* Presence sits behind the score line — context, not the headline. */}
        <path
          d={geometry.presenceLine}
          fill="none"
          stroke="var(--color-ink-400)"
          strokeWidth={1}
          strokeDasharray="2 4"
          className="animate-draw"
          style={{ "--dash": geometry.dash } as React.CSSProperties}
        />
        <path
          d={geometry.scoreLine}
          fill="none"
          stroke="var(--color-sodium-300)"
          strokeWidth={2}
          strokeLinejoin="round"
          strokeLinecap="round"
          className="animate-draw"
          style={{ "--dash": geometry.dash } as React.CSSProperties}
        />

        {/* Cursor: a 1px stem, not a shaded band. */}
        <line
          x1={activeX}
          x2={activeX}
          y1={PAD.top}
          y2={PAD.top + PLOT_H}
          stroke="var(--color-sodium-500)"
          strokeWidth={1}
        />
        <rect
          x={activeX - 2}
          y={geometry.yScore(activePoint.presence) - 2}
          width={4}
          height={4}
          fill="var(--color-ink-000)"
          stroke="var(--color-ink-500)"
          strokeWidth={1}
        />
        <circle
          cx={activeX}
          cy={geometry.yScore(activePoint.score)}
          r={3.5}
          fill="var(--color-ink-000)"
          stroke="var(--color-sodium-300)"
          strokeWidth={1.5}
        />
      </svg>

      {/* Readout — plain DOM, so the numbers are set in the page's own type
          rather than in SVG text nobody can select. */}
      <div
        id={readoutId}
        aria-live="polite"
        className="flex flex-wrap items-baseline gap-x-8 gap-y-2 border-t border-ink-250 px-5 py-3"
      >
        <span className="t-label text-ink-500">
          {cursor === null ? "Latest" : "Cursor"}
        </span>
        <span className="tnum t-data text-ink-600">
          {fmtDateLong(activePoint.date)}
        </span>

        <span className="flex items-baseline gap-2">
          <span
            aria-hidden
            className="inline-block h-0.5 w-4 translate-y-[-4px] bg-sodium-300"
          />
          <span className="t-label text-ink-600">Score</span>
          <span className="tnum t-metric-sm text-ink-900">
            {fmtScore(activePoint.score)}
          </span>
        </span>

        <span className="flex items-baseline gap-2">
          <span
            aria-hidden
            className="inline-block h-px w-4 translate-y-[-4px] bg-ink-400"
          />
          <span className="t-label text-ink-600">Presence</span>
          <span className="tnum t-metric-sm text-ink-800">
            {fmtPct(activePoint.presence)}
          </span>
        </span>

        <span className="t-micro text-ink-600">
          Arrows read a day · esc returns to latest
        </span>
      </div>
    </div>
  );
}

function build(points: TrendPoint[]) {
  const n = points.length;
  const x = (i: number) => (n <= 1 ? PAD.left : PAD.left + (i / (n - 1)) * PLOT_W);

  // Fixed 0..100 domain: an axis that rescales makes trends look like noise.
  const yScore = (v: number) => PAD.top + PLOT_H - (v / 100) * PLOT_H;

  const ticks = [0, 25, 50, 75, 100].map((value) => ({ value, y: yScore(value) }));

  const line = (get: (p: TrendPoint) => number) =>
    points
      .map(
        (p, i) =>
          `${i === 0 ? "M" : "L"}${x(i).toFixed(2)},${yScore(get(p)).toFixed(2)}`,
      )
      .join(" ");

  const scoreLine = line((p) => p.score);
  const presenceLine = line((p) => p.presence);

  const count = Math.min(5, n);
  const dateTicks = Array.from({ length: count }, (_, k) => {
    const index = count === 1 ? 0 : Math.round((k / (count - 1)) * (n - 1));
    return {
      index,
      anchor: (k === 0 ? "start" : k === count - 1 ? "end" : "middle") as
        | "start"
        | "middle"
        | "end",
    };
  });

  // Rough path length — only needs to exceed the real one for the draw-in.
  const dash = Math.round(PLOT_W * 1.6);

  return { x, yScore, ticks, dateTicks, scoreLine, presenceLine, dash };
}

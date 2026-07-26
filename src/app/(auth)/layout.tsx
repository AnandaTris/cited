import Link from "next/link";
import { connection } from "next/server";
import type { CSSProperties, ReactNode } from "react";

import { ThemeToggle } from "@/components/ui";
import { liveScanAvailable } from "@/lib/scan/provider";
import { ASSISTANTS } from "@/lib/types";

/**
 * Split layout for /login and /signup: the product's claim on the left, the
 * form alone on the right. No site nav — there is one thing to do here.
 *
 * The two halves are separated by a single vertical hairline and one surface
 * step (ink-050 against ink-000). That is the whole device — no card, no glow,
 * no decorative grid. DESIGN.md §2.6: depth is a surface step plus a hairline.
 *
 * The counters come from `queryable`, not `mode`. `mode` says whether a vendor
 * exposes an answer API at all; only `queryable` says whether this build asks
 * it. Counting `mode` here advertised four live surfaces against a scanner that
 * reaches one, on the two pages where a prospect decides whether to trust us.
 *
 * And `queryable` alone is still a claim about the build, not about the process
 * serving the request. A deployment with no ANTHROPIC_API_KEY queries nothing,
 * so "Queried live: 1" over a scanner that cannot reach a single surface is the
 * exact failure this product exists to avoid — stated, moreover, three
 * centimetres above a form that promises the numbers behind the login are
 * measured. `connection()` first, per next/server: whether a stranger is being
 * promised a measurement has to be answered by the running server, never by
 * whatever happened to be in the environment at build time.
 */
export default async function AuthLayout({ children }: { children: ReactNode }) {
  await connection();

  const scannerReady = liveScanAvailable();
  const queried = scannerReady ? ASSISTANTS.filter((a) => a.queryable).length : 0;
  const unmeasured = ASSISTANTS.length - queried;

  return (
    <main className="grid flex-1 lg:grid-cols-[1fr_minmax(27rem,34rem)]">
      {/* The claim column is the instrument: those three counters are
          measurements, and the split then says the thing the product says —
          the machine's readout on one side, your action on the other. */}
      <aside className="instrument hidden border-r border-ink-250 bg-ink-050 lg:flex lg:flex-col lg:justify-between">
        <div className="px-10 pt-8">
          <Wordmark />
        </div>

        <div className="px-10 pb-12">
          <p className="t-label text-ink-500">
            {scannerReady ? "Measured, not simulated" : "Nothing here is measured"}
          </p>

          <p className="t-d2 mt-5 max-w-[16ch] text-ink-900">
            One number you can reproduce.
          </p>

          <dl
            className="hairline-grid mt-10 max-w-[32rem]"
            style={{ "--cols": 3 } as CSSProperties}
          >
            <Counter value={ASSISTANTS.length} label="Assistants tracked" />
            <Counter value={queried} label="Queried live" />
            <Counter value={unmeasured} label="Not measured" />
          </dl>

          <p className="prose mt-8 max-w-[46ch] text-ink-700">
            Every figure in your account is traced to the scan that produced it and
            labelled measured or modelled. The surfaces we cannot query are left out
            of the score rather than estimated.
          </p>

          {scannerReady ? null : (
            <p className="t-prose-sm mt-4 max-w-[46ch] text-ink-600">
              This deployment has no assistant API key, so no surface is being queried
              and every number it can show is modelled.
            </p>
          )}
        </div>
      </aside>

      {/* There is no site nav on these two pages — there is one thing to do
          here — so the polarity control sits at the top of the form column,
          out of the form's own tab order path but reachable before it. */}
      <section className="flex flex-col items-center justify-center gap-8 px-5 py-14 sm:px-10">
        {/* Aligned to the form's own right edge rather than the column's, or it
            reads as belonging to the page instead of to this panel. */}
        <div className="flex w-full max-w-[26rem] justify-end">
          <ThemeToggle />
        </div>
        <div className="w-full max-w-[26rem]">{children}</div>
      </section>
    </main>
  );
}

/**
 * The wordmark: Newsreader, plus a 3px Sodium square baseline-aligned to the
 * x-height. That square is the only logo, and one of the six places DESIGN.md
 * §2.3 licenses the accent.
 */
function Wordmark() {
  return (
    <Link
      href="/"
      className="press inline-flex items-baseline gap-1.5 text-ink-900 hover:text-ink-max"
    >
      <span className="t-d4">Cited</span>
      <span aria-hidden className="block size-[3px] bg-sodium-300" />
    </Link>
  );
}

function Counter({ value, label }: { value: number; label: string }) {
  return (
    <div className="px-4 py-4">
      <dt className="t-label text-ink-500">{label}</dt>
      <dd className="tnum t-metric-md mt-2 text-ink-900">{value}</dd>
    </div>
  );
}

import type { Metadata, Viewport } from "next";
import { Geist_Mono, Radio_Canada } from "next/font/google";

import { CANVAS, NO_JS_CLASS, THEME_INIT_SCRIPT } from "@/lib/theme";

import "./globals.css";

/**
 * Two faces. One reads, one measures — and neither is a serif any more.
 *
 * Radio Canada was drawn by Coppers and Brasses as a public broadcaster's
 * wayfinding and identity face: it exists to be read off a wall, at an angle,
 * by someone who is late. That is the concourse this product borrows its whole
 * grammar from, which is why it is here rather than another workhorse grotesk.
 * It ships a real width axis (wdth 75–100) alongside weight (300–700), and the
 * axis is the point: a board expresses hierarchy by *condensation*, not by size
 * alone. Display type sets narrow and heavy the way a destination row is
 * painted; body type sets at normal width and normal weight and is simply
 * readable. `axes: ["wdth"]` is what ships the axis — without it every
 * `font-stretch` in globals.css is silently inert.
 *
 * It replaces Archivo, which had the right lineage — American gothic signage —
 * but the wrong specificity: rank 35 on Google Fonts, drawn for general use.
 * Two range changes came with the swap and both were checked against what the
 * scale actually asks for. Width narrowed from 62–125 to 75–100; every
 * `font-stretch` in the system is 84–92%, so all of them still land inside it.
 * Weight is the tighter one: the ceiling drops from 900 to 700, so `.t-d1` and
 * `.t-d2` at 700 now sit at the face's maximum rather than mid-range. Nothing
 * clamps, but there is no heavier position left to reach for.
 *
 * Geist Mono is demoted. It was previously the *default family for the entire
 * document*, which is the single largest reason the old page did not read:
 * spec tables, labels, buttons and captions were all set in monospace. It now
 * carries figures, codes, identifiers and verbatim prompt text only — the
 * fixed-cell content a board genuinely sets in fixed cells. Its figures are
 * tabular by default, which is what lets a live value update without
 * reflowing the row it sits in.
 */

const radioCanada = Radio_Canada({
  variable: "--font-radio-canada",
  subsets: ["latin"],
  axes: ["wdth"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://cited.app"),
  title: "Cited — AI search visibility, with the error bars shown",
  description:
    "Cited measures how often AI assistants name your clients for the prompts their buyers actually ask, and publishes the run count, the confidence interval and the prompt set behind every number. Modelled data is labelled as modelled.",
  applicationName: "Cited",
  openGraph: {
    type: "website",
    url: "/",
    siteName: "Cited",
    title: "Cited — AI search visibility, with the error bars shown",
    description:
      "A visibility rate, the run count behind it, and the interval. The prompt set is disclosed and the score formula is published. We never ship a rank.",
    locale: "en_US",
  },
};

/**
 * Both grounds are real, so the document advertises both. The literals track
 * `--color-ink-000` in each scope in globals.css; tests/theme.test.ts asserts
 * they still match, because a hardcoded second copy invites exactly that drift.
 */
export const viewport: Viewport = {
  colorScheme: "light dark",
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: CANVAS.dark },
    { media: "(prefers-color-scheme: light)", color: CANVAS.light },
  ],
};

/**
 * The direction contract. Emitted as a real HTML comment so it survives the
 * production build and can be grepped out of `.next/` — a contract the build
 * erases is a contract nobody can audit.
 */
const DIRECTION_CONTRACT = `
  IMPECCABLE DIRECTION CONTRACT — Cited, 2026-07-29

  THESIS: A measurement you can act on names its own cause. This page refuses the
  category dashboard-hero-with-feature-cards, and the austere broadsheet it used
  to be; it is a departure board, where a delay must state a reason code.

  OWN-WORLD: Bright concourse hall (near-white, generous) with graphite boards
  bolted into it. Ruled rows, fixed columns that never move, a status lamp per
  row. Departure green = live/measured. Signage red = not queried. Steel blue =
  modelled/provenance. Radio Canada condensed for board type, mono for figures
  only.

  STORY: An agency founder sees their clients as rows on a live board, learns
  that five of six surfaces are struck through with a stated reason, believes a
  vendor that prints its own gaps, and runs a free check on a client domain.

  FIRST VIEWPORT: Bright hall. Left, a condensed headline and the domain field.
  Right, one dark board: prompt rows, position, run count, interval, lamp. The
  primary action sits in the board header as a destination input.

  FORM: Concourse Board — candidate 6 of 7 on the resonance-ordered list,
  fused with the split-flap concourse staging. Seed key 501e81a2.

  FINISH: unreviewed and undocumented is unfinished; this build ends with the
  finish review, the verdict, and DESIGN.md
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    /**
     * The server cannot know the reader's polarity, so it emits the @theme
     * default and THEME_INIT_SCRIPT corrects both attributes during HTML
     * parsing — before the first paint, and before React is involved at all.
     * `suppressHydrationWarning` is what lets the DOM win that argument; per
     * Next's "preventing flash before hydration" guide it is required here,
     * because without it React treats the changed attributes as a hydration
     * error and client-renders the whole tree, losing the correction.
     */
    <html
      lang="en"
      data-theme="dark"
      data-theme-choice="system"
      suppressHydrationWarning
      className={`${NO_JS_CLASS} ${radioCanada.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="flex min-h-full flex-col bg-ink-000 text-ink-700">
        <div hidden dangerouslySetInnerHTML={{ __html: `<!--${DIRECTION_CONTRACT}-->` }} />
        {children}
      </body>
    </html>
  );
}

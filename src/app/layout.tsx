import type { Metadata, Viewport } from "next";
import { Geist_Mono, Newsreader } from "next/font/google";

import { CANVAS, NO_JS_CLASS, THEME_INIT_SCRIPT } from "@/lib/theme";

import "./globals.css";

/**
 * Two faces, and only two. The serif speaks; the mono measures.
 *
 * Newsreader carries the argument — claims, annotations, the drift referee's
 * voice. It is chosen over a one-master display serif because it has a real
 * optical-size axis: at `opsz 72` it sharpens and tightens, at `opsz 16` it
 * opens up for reading. An optical-size axis is the closest thing typography
 * has to an instrument calibration, which is the whole brief. `axes: ["opsz"]`
 * is what exposes it; without that flag only the weight axis ships and every
 * `font-variation-settings: "opsz" …` in globals.css is silently inert.
 *
 * Geist Mono carries everything else: values, labels, controls, identifiers,
 * and the body copy. Its figures are tabular by default, which is what lets a
 * live cell update without reflowing the row it sits in.
 *
 * There is deliberately no third face. The third face is always the tell.
 */

const newsreader = Newsreader({
  variable: "--font-newsreader",
  subsets: ["latin"],
  style: ["normal", "italic"],
  axes: ["opsz"],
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
    "Cited measures how often AI assistants name your brand for the prompts your buyers actually ask, and publishes the run count, the confidence interval and the prompt set behind every number. Modelled data is labelled as modelled.",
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
 * Both grounds are real, so the document advertises both.
 *
 * This used to read `colorScheme: "dark"` with a comment claiming the product
 * was "dark-only by construction", and `themeColor: "#08090b"` — a canvas value
 * that had been two revisions of the ink ramp out of date. Neither survived the
 * paper ground: `/`, `/scan` and the auth pages each had to re-declare
 * `colorScheme: "light"` to stop the browser framing stock in a dark URL bar,
 * which made polarity a property of the route.
 *
 * Now it is a property of the reader. `colorScheme: "light dark"` tells the
 * browser to render form controls and scrollbars for whichever ground is live,
 * and the two media-scoped theme colours cover the default case. ThemeToggle
 * rewrites their content when a reader overrides the OS — see `paintChrome`.
 *
 * The literals track `--color-ink-000` in each scope in globals.css.
 * tests/theme.test.ts asserts they still match, because the stale #08090b is
 * exactly the drift a hardcoded second copy invites.
 */
export const viewport: Viewport = {
  colorScheme: "light dark",
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: CANVAS.dark },
    { media: "(prefers-color-scheme: light)", color: CANVAS.light },
  ],
};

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
      className={`${NO_JS_CLASS} ${newsreader.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="flex min-h-full flex-col bg-ink-000 text-ink-700">
        {children}
      </body>
    </html>
  );
}

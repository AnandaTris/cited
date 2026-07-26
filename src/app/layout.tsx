import type { Metadata, Viewport } from "next";
import { Geist_Mono, Newsreader } from "next/font/google";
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
 * The product is dark-only by construction — the whole colour system is a cold
 * near-black ramp with a single warm accent, and there is no light counterpart.
 * Declaring that here stops the browser painting a white flash before CSS
 * lands, and stops mobile chrome framing a dark page in a light bar.
 */
export const viewport: Viewport = {
  colorScheme: "dark",
  themeColor: "#08090b",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${newsreader.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-ink-000 text-ink-700">
        {children}
      </body>
    </html>
  );
}

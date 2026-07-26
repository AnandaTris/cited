import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { getCurrentUser } from "@/lib/auth/current-user";
import { isDatabaseConfigured } from "@/lib/db/client";
import FormNotice from "../_components/FormNotice";
import LoginForm from "../_components/LoginForm";
import { DEFAULT_DESTINATION, destinationFrom } from "../_lib/internal-path";

export const metadata: Metadata = {
  title: "Sign in — Cited",
  robots: { index: false, follow: false },
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const { next } = await searchParams;
  const destination = destinationFrom(next);

  // Resolved, not merely present. A cookie that no longer names a live session
  // must fall through to the form — bouncing on presence alone is what made
  // /login and /app redirect to each other forever.
  if (await getCurrentUser()) redirect(destination);

  const accountsEnabled = isDatabaseConfigured();
  const signupHref =
    destination === DEFAULT_DESTINATION
      ? "/signup"
      : `/signup?next=${encodeURIComponent(destination)}`;

  return (
    <div>
      {/* The aside carries the wordmark on wide screens; below that breakpoint
          the aside is gone and this is the only way back out. */}
      <Link
        href="/"
        className="press inline-flex items-baseline gap-1.5 text-ink-900 hover:text-ink-max lg:hidden"
      >
        <span className="t-d4">Cited</span>
        <span aria-hidden className="block size-[3px] bg-sodium-300" />
      </Link>

      <p className="t-label mt-8 text-ink-500 lg:mt-0">Sign in</p>
      <h1 className="t-d2 mt-3 text-ink-900">Welcome back.</h1>
      <p className="prose mt-3 text-ink-700">
        Pick up where your last scan left off.
      </p>

      {accountsEnabled ? null : (
        <div className="mt-6">
          <FormNotice tone="warn">
            This deployment has no database, so it has no accounts. Everything it can
            show is modelled —{" "}
            <Link href="/dashboard">open the demo dashboard</Link> instead.
          </FormNotice>
        </div>
      )}

      <LoginForm destination={destination} accountsEnabled={accountsEnabled} />

      <p className="t-data mt-8 border-t border-ink-250 pt-5 text-ink-600">
        No account yet?{" "}
        <Link
          href={signupHref}
          className="press text-sodium-300 underline underline-offset-4 hover:text-sodium-200"
        >
          Create one
        </Link>
      </p>
    </div>
  );
}

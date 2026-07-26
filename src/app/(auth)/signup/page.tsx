import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { getCurrentUser } from "@/lib/auth/current-user";
import { MIN_PASSWORD_LENGTH } from "@/lib/auth/password";
import { TRIAL_DAYS } from "@/lib/auth/signup";
import { isDatabaseConfigured } from "@/lib/db/client";
import FormNotice from "../_components/FormNotice";
import SignupForm from "../_components/SignupForm";
import { DEFAULT_DESTINATION, destinationFrom } from "../_lib/internal-path";

export const metadata: Metadata = {
  title: "Create an account — Cited",
  robots: { index: false, follow: false },
};

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const { next } = await searchParams;
  const destination = destinationFrom(next);

  // See the note in ../login/page.tsx: resolved session, not bare cookie.
  if (await getCurrentUser()) redirect(destination);

  const accountsEnabled = isDatabaseConfigured();
  const loginHref =
    destination === DEFAULT_DESTINATION
      ? "/login"
      : `/login?next=${encodeURIComponent(destination)}`;

  return (
    <div>
      <Link
        href="/"
        className="press inline-flex items-baseline gap-1.5 text-ink-900 hover:text-ink-max lg:hidden"
      >
        <span className="t-d4">Cited</span>
        <span aria-hidden className="block size-[3px] bg-sodium-300" />
      </Link>

      <p className="t-label mt-8 text-ink-500 lg:mt-0">
        Trial · {TRIAL_DAYS} days
      </p>
      <h1 className="t-d2 mt-3 text-ink-900">Create an account.</h1>
      <p className="prose mt-3 text-ink-700">
        {TRIAL_DAYS} days on the trial plan. Your first scan runs as soon as you add a
        workspace.
      </p>

      {accountsEnabled ? null : (
        <div className="mt-6">
          <FormNotice tone="warn">
            This deployment has no database, so it cannot create accounts. Everything it
            can show is modelled —{" "}
            <Link href="/dashboard">open the demo dashboard</Link> instead.
          </FormNotice>
        </div>
      )}

      <SignupForm
        destination={destination}
        accountsEnabled={accountsEnabled}
        minPasswordLength={MIN_PASSWORD_LENGTH}
      />

      <p className="t-data mt-8 border-t border-ink-250 pt-5 text-ink-600">
        Already have an account?{" "}
        <Link
          href={loginHref}
          className="press text-sodium-300 underline underline-offset-4 hover:text-sodium-200"
        >
          Sign in
        </Link>
      </p>
    </div>
  );
}

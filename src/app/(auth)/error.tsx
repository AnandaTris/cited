"use client";

import { buttonClass } from "@/components/ui";

/**
 * Uncaught faults on the auth pages — the database being unreachable, mainly.
 * Expected failures (bad password, taken email) never reach here; they come
 * back as form state. So this says "us, not you", and offers a retry.
 *
 * `error.message` is deliberately not rendered: in production it is a digest,
 * and in development it can carry a connection string.
 *
 * No colour. A failure of ours gets the hatch rail, per DESIGN.md §2.3 — the
 * accent is reserved for the one thing worth pressing, which here is Try again.
 */
export default function AuthError({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  return (
    <div>
      <div className="flex rounded-0 border border-ink-300 bg-ink-050">
        <span aria-hidden className="hatch w-2 shrink-0 border-r border-ink-300" />
        <div className="min-w-0 px-4 py-4">
          <p className="t-label text-ink-600">Sign-in is down</p>
          <h1 className="t-d3 mt-3 text-ink-900">Our side, not yours.</h1>
          <p className="prose mt-3 text-ink-700">
            Something here failed while handling that request. Your account is
            untouched and nothing was changed.
          </p>
          {error.digest ? (
            <p className="tnum t-micro mt-4 text-ink-500">
              Reference {error.digest}
            </p>
          ) : null}
        </div>
      </div>

      <button
        type="button"
        onClick={() => unstable_retry()}
        className={buttonClass("primary", "md", "mt-6 w-full")}
      >
        Try again
      </button>
    </div>
  );
}

"use client";

import { useEffect } from "react";

import { buttonClass } from "@/components/ui";

/**
 * Segment error boundary. Expected failures — plan limits, bad input, a
 * workspace the caller does not own — never reach here; they come back as
 * action state. Anything that does reach here is a bug or a dead database, so
 * the copy says that rather than guessing.
 *
 * Hatch and label, not a red panel: DESIGN.md §2.3 keeps colour for values, and
 * a crimson box on a monitoring product reads as "your visibility collapsed"
 * when what happened is that a query timed out.
 */
export default function AppError({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="max-w-[640px] rounded-0 border border-ink-300 bg-ink-050" role="alert">
      <p className="hatch t-label border-b border-ink-300 px-5 py-2.5 text-ink-600">
        Page failed to load
      </p>
      <div className="px-5 py-5">
        <h1 className="t-d3 text-ink-900">Nothing was changed.</h1>
        <p className="prose mt-3 text-ink-700">
          Retrying re-runs the request. If it keeps failing, the database is
          probably unreachable — no data has been written either way.
        </p>
        {error.digest ? (
          <p className="tnum t-micro mt-4 text-ink-500">Reference {error.digest}</p>
        ) : null}
        <button
          type="button"
          onClick={() => unstable_retry()}
          className={buttonClass("primary", "md", "mt-5")}
        >
          Try again
        </button>
      </div>
    </div>
  );
}

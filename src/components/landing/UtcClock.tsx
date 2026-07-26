"use client";

import { useEffect, useState } from "react";

/**
 * The bezel clock the spine and the footer carry.
 *
 * It renders a dashed placeholder on the server and on the first client paint,
 * then starts. That is not a nicety: a clock read during render is a value that
 * differs between the two, and the fix for a hydration mismatch is never to
 * suppress the warning.
 *
 * Tabular figures, so a ticking second never reflows the line it sits in.
 */
export default function UtcClock({ className }: { className?: string }) {
  const [time, setTime] = useState<string | null>(null);

  useEffect(() => {
    const tick = () => setTime(new Date().toISOString().slice(11, 19));
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <span className={className}>
      <span className="tnum">{time ?? "--:--:--"}</span> UTC
    </span>
  );
}

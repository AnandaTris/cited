"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/**
 * The section row.
 *
 * The active tab is marked with a 1px Sodium rule sitting on the row's own
 * bottom hairline — DESIGN.md §2.6 has no 2px border in the system at all, and
 * emphasis comes from colour rather than thickness. The rule is an element, not
 * a border, so switching tabs never shifts the row by a pixel.
 *
 * This is the one place per screen the accent marks "active", which is its
 * whole licensed budget for that job.
 */

const LINKS = [
  { href: "/app", label: "Overview" },
  { href: "/app/prompts", label: "Prompts" },
  { href: "/app/competitors", label: "Competitors" },
  { href: "/app/api-keys", label: "API" },
  { href: "/app/billing", label: "Billing" },
  { href: "/app/settings", label: "Settings" },
] as const;

export default function AppNav() {
  const pathname = usePathname();

  return (
    <nav aria-label="Workspace sections">
      <ul className="flex flex-wrap items-center">
        {LINKS.map((link) => {
          // Overview owns exactly /app; everything else owns its subtree.
          const active =
            link.href === "/app" ? pathname === "/app" : pathname.startsWith(link.href);
          return (
            <li key={link.href}>
              <Link
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={`press relative inline-flex h-9 items-center px-3 t-label ${
                  active ? "text-ink-900" : "text-ink-500 hover:text-ink-800"
                }`}
              >
                {link.label}
                {active ? (
                  <span
                    aria-hidden
                    className="absolute inset-x-0 -bottom-px block h-px bg-sodium-300"
                  />
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

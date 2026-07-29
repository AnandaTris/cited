import type { ReactNode, TdHTMLAttributes, ThHTMLAttributes } from "react";

import { cx } from "./cx";

/**
 * Tables.
 *
 * Zero radius, always. Data is not rounded, and the square table is most of
 * what separates this from every other dark SaaS dashboard. Rows are 28–36px,
 * numerals are tabular and right-aligned, headers can stick, and the zebra is
 * a single surface step rather than a visible stripe.
 *
 * The whole thing is a real `<table>`: a grid of `<div>`s loses row and column
 * association, which on the matrix — the product's centre of gravity — makes
 * the data unreadable to anyone not looking at it.
 */

export type RowHeight = "tight" | "base" | "loose";

const ROW_HEIGHT: Record<RowHeight, string> = {
  tight: "h-row-tight", // 28px — the matrix
  base: "h-row-base", // 32px — lists
  loose: "h-row-loose", // 36px — the answer tape
};

/**
 * Horizontal scroll container. Wide tables scroll inside their own box; the
 * page body must never scroll sideways.
 */
export function TableScroll({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cx("w-full overflow-x-auto", className)}>{children}</div>
  );
}

export function Table({
  zebra = false,
  sticky = false,
  className,
  children,
  caption,
}: {
  zebra?: boolean;
  /** Sticky header. Needs a scroll container with a bounded height. */
  sticky?: boolean;
  className?: string;
  children: ReactNode;
  /** Visually hidden by default — screen readers still get the summary. */
  caption?: ReactNode;
}) {
  return (
    <table
      className={cx(
        "table-0 t-cell",
        zebra && "table-zebra",
        sticky && "table-sticky",
        className,
      )}
    >
      {caption ? <caption className="sr-only">{caption}</caption> : null}
      {children}
    </table>
  );
}

export function THead({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return <thead className={className}>{children}</thead>;
}

export function TBody({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return <tbody className={className}>{children}</tbody>;
}

export function TR({
  height = "base",
  selected = false,
  className,
  children,
  ...rest
}: {
  height?: RowHeight;
  /** Left Sodium tick plus a surface step — never a border, which would shift the row. */
  selected?: boolean;
  className?: string;
  children: ReactNode;
} & React.HTMLAttributes<HTMLTableRowElement>) {
  return (
    <tr
      aria-selected={selected || undefined}
      className={cx(
        ROW_HEIGHT[height],
        selected && "row-selected",
        className,
      )}
      {...rest}
    >
      {children}
    </tr>
  );
}

export function TH({
  numeric = false,
  className,
  children,
  scope = "col",
  ...rest
}: {
  numeric?: boolean;
  className?: string;
  children?: ReactNode;
} & ThHTMLAttributes<HTMLTableCellElement>) {
  return (
    <th
      scope={scope}
      className={cx(
        "px-3 py-2 t-label text-ink-600",
        numeric && "text-right",
        className,
      )}
      {...rest}
    >
      {children}
    </th>
  );
}

export function TD({
  numeric = false,
  className,
  children,
  ...rest
}: {
  /** Tabular figures, right-aligned. Every number in a column, without exception. */
  numeric?: boolean;
  className?: string;
  children?: ReactNode;
} & TdHTMLAttributes<HTMLTableCellElement>) {
  return (
    <td
      className={cx(
        "px-3 py-2 align-middle",
        numeric ? "font-mono tnum text-right text-ink-800" : "text-ink-700",
        className,
      )}
      {...rest}
    >
      {children}
    </td>
  );
}

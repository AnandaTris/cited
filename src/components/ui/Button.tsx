import Link from "next/link";
import type { ButtonHTMLAttributes, ComponentProps } from "react";

import { cx } from "./cx";

/**
 * Controls.
 *
 * Serif has no business in a control, so every button is mono at `t-ui`.
 * Radius is 2px — the tight one — because 4px is reserved for panels, and
 * anything above that is the uniform-16px-everywhere tell.
 *
 * Sodium is licensed for the primary CTA at **one per viewport**. If a screen
 * needs two amber buttons, one of them is not primary.
 */

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "sm" | "md";

const BASE =
  "press inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-1 border whitespace-nowrap t-ui uppercase disabled:cursor-not-allowed disabled:opacity-50 aria-disabled:cursor-not-allowed aria-disabled:opacity-50";

const SIZES: Record<ButtonSize, string> = {
  sm: "h-7 px-2.5",
  md: "h-10 px-4",
};

const VARIANTS: Record<ButtonVariant, string> = {
  // The one accent object, and the one that does not change between grounds.
  //
  // It cannot ride the sodium ramp, because that ramp reverses on paper: a
  // `bg-sodium-300` button would render bright amber on dark and dark brown on
  // stock. `accent-fill` is declared once in @theme and overridden by neither
  // scope, so the primary CTA is the same #ffaf3d on the marketing page and in
  // the app. Near-black on it, not white — white on amber is a 2.1:1 mistake;
  // #1c1205 on #ffaf3d is 10.06:1.
  primary:
    "border-accent-fill bg-accent-fill text-accent-on-fill hover:border-accent-fill-hover hover:bg-accent-fill-hover active:border-accent-fill-active active:bg-accent-fill-active",
  // Hairline only. Earns Sodium on hover, which is how the page shows what is
  // interactive without spending accent on every control at rest.
  secondary:
    "border-ink-300 bg-transparent text-ink-700 hover:border-sodium-500 hover:text-sodium-300",
  ghost:
    "border-transparent bg-transparent text-ink-600 hover:text-ink-900",
  danger:
    "border-ink-300 bg-transparent text-ink-600 hover:border-sig-down hover:text-sig-down",
};

/**
 * Exported so the same control surface can be worn by things that are not
 * `<button>` — a `<label>` acting as a file picker, an external `<a>`, a form
 * submit in a Client Component. Copying these strings is how a design system
 * starts to drift.
 */
export function buttonClass(
  variant: ButtonVariant = "secondary",
  size: ButtonSize = "md",
  className?: string,
): string {
  return cx(BASE, SIZES[size], VARIANTS[variant], className);
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

export function Button({
  variant = "secondary",
  size = "md",
  className,
  type = "button",
  ...rest
}: ButtonProps) {
  return (
    <button type={type} className={buttonClass(variant, size, className)} {...rest} />
  );
}

export type ButtonLinkProps = ComponentProps<typeof Link> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
};

export function ButtonLink({
  variant = "secondary",
  size = "md",
  className,
  ...rest
}: ButtonLinkProps) {
  return <Link className={buttonClass(variant, size, className)} {...rest} />;
}

/**
 * A keycap, for the shortcut hints that make a keyboard-first product legible
 * to the people who care that it is one.
 */
export function Keycap({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <kbd
      className={cx(
        "inline-flex h-5 min-w-5 items-center justify-center rounded-1 border border-ink-300 px-1 t-micro text-ink-500",
        className,
      )}
    >
      {children}
    </kbd>
  );
}

export default Button;

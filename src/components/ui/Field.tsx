import type {
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from "react";

import { cx } from "./cx";

/**
 * Form furniture. Server Components — they hold no state, so they render
 * inside a Server Function form without crossing the client boundary.
 *
 * Controls are 40px, 2px radius, `ink-150` fill against a 1px `ink-250`
 * hairline, set in mono at `t-ui`. Focus is the global inset Sodium ring from
 * globals.css: inset, so focus never changes layout in a dense grid.
 */

/**
 * Deliberately not the `.press` class the buttons use: that carries an
 * `:active` scale, and a text field that shrinks when you click into it is
 * a control fighting its user. Colour moves; geometry does not.
 */
export const inputClass =
  "w-full rounded-1 border border-ink-250 bg-ink-150 px-3 t-ui text-ink-900 placeholder:text-ink-500 transition-colors duration-[90ms] ease-out hover:border-ink-300 disabled:cursor-not-allowed disabled:opacity-50";

/**
 * Label, control, hint and error in the right order with the right gaps.
 * Pass the control as `children`; `htmlFor` is required because a label that
 * is not associated with its input is decoration.
 */
export function Field({
  htmlFor,
  label,
  hint,
  error,
  required = false,
  className,
  children,
}: {
  htmlFor: string;
  label: ReactNode;
  /** Shown under the control. Explains the constraint before it is violated. */
  hint?: ReactNode;
  /** Shown instead of the hint when present, and wired up via aria-describedby. */
  error?: ReactNode;
  required?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cx("flex flex-col gap-1.5", className)}>
      <label htmlFor={htmlFor} className="t-label text-ink-500">
        {label}
        {required ? (
          <>
            {" "}
            <span className="text-sodium-300" aria-hidden>
              *
            </span>
            <span className="sr-only">(required)</span>
          </>
        ) : null}
      </label>

      {children}

      {error ? (
        <p id={`${htmlFor}-error`} className="t-prose-sm text-sig-down">
          {error}
        </p>
      ) : hint ? (
        <p id={`${htmlFor}-hint`} className="t-prose-sm text-ink-500">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export function Input({
  className,
  ...rest
}: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cx(inputClass, "h-10", className)} {...rest} />;
}

export function Select({
  className,
  children,
  ...rest
}: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={cx(inputClass, "h-10 cursor-pointer", className)} {...rest}>
      {children}
    </select>
  );
}

export function Textarea({
  className,
  rows = 4,
  ...rest
}: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      rows={rows}
      className={cx(inputClass, "resize-y py-2 leading-relaxed", className)}
      {...rest}
    />
  );
}

/**
 * The common case in one component: a labelled text input wired to its own
 * hint and error. Reach for `Field` + `Input` when the control is not an
 * `<input>` or the layout is not vertical.
 */
export function TextField({
  id,
  name,
  label,
  hint,
  error,
  required = false,
  className,
  ...rest
}: {
  id: string;
  name: string;
  label: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  required?: boolean;
  className?: string;
} & Omit<InputHTMLAttributes<HTMLInputElement>, "id" | "name" | "required">) {
  return (
    <Field
      htmlFor={id}
      label={label}
      hint={hint}
      error={error}
      required={required}
      className={className}
    >
      <Input
        id={id}
        name={name}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
        {...rest}
      />
    </Field>
  );
}

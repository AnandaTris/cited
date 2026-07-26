import type { ReactNode } from "react";

import { Field as UiField, Input, Select } from "@/components/ui";
import { PROMPT_INTENTS } from "@/lib/types";

/**
 * Form furniture. Server Components — they hold no state, so they render
 * inside an ActionForm's children without crossing the client boundary.
 *
 * Both wrap the design system's primitives rather than restating their classes:
 * copying `inputClass` into a second file is how a design system starts to
 * drift, and there are already two form vocabularies in this repo.
 */

export function Field({
  id,
  name,
  label,
  hint,
  defaultValue,
  placeholder,
  required = false,
  maxLength,
  className,
}: {
  id: string;
  name: string;
  label: string;
  hint?: ReactNode;
  defaultValue?: string;
  placeholder?: string;
  required?: boolean;
  maxLength?: number;
  className?: string;
}) {
  return (
    <UiField
      htmlFor={id}
      label={label}
      hint={hint}
      required={required}
      className={className}
    >
      <Input
        id={id}
        name={name}
        defaultValue={defaultValue}
        placeholder={placeholder}
        required={required}
        maxLength={maxLength}
        aria-describedby={hint ? `${id}-hint` : undefined}
      />
    </UiField>
  );
}

export function IntentSelect({
  id,
  name = "intent",
  label = "Intent",
  defaultValue = "discovery",
  className,
  labelled = true,
}: {
  id: string;
  name?: string;
  label?: string;
  defaultValue?: string;
  className?: string;
  labelled?: boolean;
}) {
  const control = (
    <Select id={id} name={name} defaultValue={defaultValue}>
      {PROMPT_INTENTS.map((intent) => (
        <option key={intent.id} value={intent.id}>
          {intent.label}
        </option>
      ))}
    </Select>
  );

  // An unlabelled select still needs its label in the accessibility tree; only
  // the visual row is dropped, and only where the column header already says it.
  if (!labelled) {
    return (
      <div className={className}>
        <label htmlFor={id} className="sr-only">
          {label}
        </label>
        {control}
      </div>
    );
  }

  return (
    <UiField htmlFor={id} label={label} className={className}>
      {control}
    </UiField>
  );
}

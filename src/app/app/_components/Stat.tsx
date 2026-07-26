import { Stat as UiStat } from "@/components/ui";

/**
 * One number in the KPI band.
 *
 * A thin adapter over the design system's `Stat`, kept so the overview's call
 * sites read the same as before. The primitive is what enforces the product
 * rule: `measured` is a first-class prop, so a modelled figure can never be
 * typeset identically to a measured one, and the direction mark carries the
 * semantic colour while the number stays ink — DESIGN.md §2.3.
 */
export default function Stat({
  label,
  value,
  delta,
  since,
  measured,
  big = false,
}: {
  label: string;
  value: string;
  delta: number;
  since: string;
  /** Omit only where provenance genuinely does not apply. */
  measured?: boolean;
  big?: boolean;
}) {
  return (
    <UiStat
      label={label}
      value={value}
      delta={delta}
      since={since}
      measured={measured}
      size={big ? "xl" : "lg"}
    />
  );
}

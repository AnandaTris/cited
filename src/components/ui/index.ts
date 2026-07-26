/**
 * Cited's design system primitives.
 *
 * Implements DESIGN.md Part 2. The tokens these compose against live in
 * src/app/globals.css; the fonts are wired in src/app/layout.tsx.
 *
 * Everything here is a Server Component except SubmitButton, which needs
 * `useFormStatus`.
 *
 * Two rules worth restating, because they are the ones a primitive can quietly
 * break:
 *
 *   1. Modelled data is never typeset as a measurement. `Stat` takes
 *      `measured`, and `SourceMark` hatches anything that was not.
 *   2. Semantic colour lands on type and 1px marks only. A delta's direction
 *      mark is coloured; the number beside it never is.
 */

export { cx, type ClassValue } from "./cx";

export {
  BRAND_SERIES,
  SERIES_COLOR,
  SERIES_VAR,
  seriesColor,
} from "./series";

export {
  Button,
  ButtonLink,
  Keycap,
  buttonClass,
  type ButtonLinkProps,
  type ButtonProps,
  type ButtonSize,
  type ButtonVariant,
} from "./Button";

export { default as SubmitButton } from "./SubmitButton";

export { default as ThemeToggle, type ThemeToggleProps } from "./ThemeToggle";

export { Panel, type PanelProps } from "./Panel";

export { Stat, StatBand, type StatProps } from "./Stat";

export { Badge, Chip, SourceMark, type BadgeTone } from "./Badge";

export {
  AbsentCell,
  Degraded,
  Delta,
  DirectionMark,
  Keyline,
  Limit,
  SentimentTick,
  Tape,
  TapeCell,
  type DeltaTone,
  type TapeState,
} from "./Marks";

export {
  TBody,
  TD,
  TH,
  THead,
  TR,
  Table,
  TableScroll,
  type RowHeight,
} from "./Table";

export {
  Field,
  Input,
  Select,
  TextField,
  Textarea,
  inputClass,
} from "./Field";

export {
  Annotation,
  Container,
  Display,
  Eyebrow,
  Micro,
  Prose,
  Rule,
  Section,
} from "./Section";

export {
  Crosshead,
  KeyNumber,
  LeadInList,
  PullQuote,
  Sidenote,
  Standfirst,
  SummaryChain,
} from "./Editorial";

export { EmptyState, ErrorNote, SkeletonRows } from "./States";

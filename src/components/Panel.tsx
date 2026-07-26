/**
 * Moved to the primitives directory. Kept as a re-export so the existing
 * callers under src/app/** keep working unchanged; import from
 * `@/components/ui` in new code.
 */
export { Panel, default } from "./ui/Panel";
export type { PanelProps } from "./ui/Panel";

/** Conditional class names, without pulling in a dependency for eight lines. */
export type ClassValue = string | false | null | undefined;

export function cx(...values: ClassValue[]): string {
  return values.filter((v): v is string => Boolean(v)).join(" ");
}

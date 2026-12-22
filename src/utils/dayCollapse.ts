/**
 * Whether a Spend day is collapsed. A tap on one day wins, then the last
 * Collapse all / Expand all (so days revealed later by Load More follow it),
 * then the list's default.
 */
export function isDayKeyCollapsed(
  overrides: Record<string, boolean>,
  bulk: boolean | null,
  key: string,
  fallback: boolean,
): boolean {
  return overrides[key] ?? bulk ?? fallback;
}

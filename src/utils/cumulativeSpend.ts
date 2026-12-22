/** Trip spend through each day, added oldest first whatever order the list shows. */
export function cumulativeByDate(
  expenses: Array<{ date: string; amount: number; excludeFromTotals?: boolean }>,
): Record<string, number> {
  const out: Record<string, number> = {};
  let running = 0;
  for (const e of [...expenses].sort((a, b) => a.date.localeCompare(b.date))) {
    if (!e.excludeFromTotals) running += e.amount;
    out[e.date] = running;
  }
  return out;
}

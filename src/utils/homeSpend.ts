import type { Expense } from '../types';

export type HomeDay = { date: string; total: number; expenses: Expense[] };

/** Newest-first day groups for trip Home, cut to `limit` rows. Day totals cover the whole day, shown or not. */
export function homeSpendDays(expenses: Expense[], limit: number): HomeDay[] {
  const sorted = [...expenses].sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt ?? 0) - (a.createdAt ?? 0));
  const totals = new Map<string, number>();
  for (const e of sorted) totals.set(e.date, (totals.get(e.date) ?? 0) + e.amount);
  const days: HomeDay[] = [];
  for (const e of sorted.slice(0, limit)) {
    const last = days[days.length - 1];
    if (last?.date === e.date) last.expenses.push(e);
    else days.push({ date: e.date, total: totals.get(e.date) ?? 0, expenses: [e] });
  }
  return days;
}

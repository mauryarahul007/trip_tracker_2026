import { describe, expect, it } from 'vitest';
import type { Expense } from '../types';
import { homeSpendDays } from './homeSpend';

const e = (id: string, date: string, amount: number) => ({ id, date, amount, createdAt: Number(id) }) as unknown as Expense;

describe('homeSpendDays', () => {
  it('groups newest first and keeps whole-day totals when rows are cut off', () => {
    const days = homeSpendDays([e('1', '2026-12-20', 10), e('2', '2026-12-21', 20), e('3', '2026-12-21', 30)], 1);
    expect(days).toHaveLength(1);
    expect(days[0].date).toBe('2026-12-21');
    expect(days[0].total).toBe(50);
    expect(days[0].expenses.map((x) => x.id)).toEqual(['3']);
  });

  it('returns nothing for no expenses', () => {
    expect(homeSpendDays([], 5)).toEqual([]);
  });
});

import { describe, expect, it } from 'vitest';
import { cumulativeByDate } from './cumulativeSpend';

describe('cumulativeByDate', () => {
  it('adds oldest first even when the list is newest first, skipping excluded rows', () => {
    expect(
      cumulativeByDate([
        { date: '2026-01-03', amount: 5 },
        { date: '2026-01-02', amount: 100, excludeFromTotals: true },
        { date: '2026-01-01', amount: 10 },
      ]),
    ).toEqual({ '2026-01-01': 10, '2026-01-02': 10, '2026-01-03': 15 });
  });
});

import { describe, expect, it } from 'vitest';
import type { Expense, Trip } from '../types';
import { buildHorizonBudgetPaceModel } from './horizonBudgetPace';

const trip = (over: Partial<Trip> = {}): Trip =>
  ({
    id: 't1',
    name: 'Goa',
    baseCurrency: 'INR',
    startDate: '2026-11-01',
    endDate: '2026-11-10',
    budget: 10000,
    createdAt: 0,
    updatedAt: 0,
    ...over,
  }) as Trip;

const expense = (amount: number): Expense => ({
  id: `e-${amount}`,
  tripId: 't1',
  title: 'Food',
  amount,
  currency: 'INR',
  date: '2026-11-02',
  paidBy: 'm1',
  category: 'food',
  splitMode: 'equal',
  splitMemberIds: ['m1'],
  resolvedShares: {},
  isSettlement: false,
  createdByUserId: null,
  createdAt: 0,
  updatedAt: 0,
});

describe('buildHorizonBudgetPaceModel', () => {
  it('shows set-budget hint when no budget', () => {
    const model = buildHorizonBudgetPaceModel(trip({ budget: undefined }), []);
    expect(model.hasBudget).toBe(false);
    expect(model.caption).toBe('See how fast the trip is spending.');
    expect(model.pill).toBe('');
    expect(model.warn).toBe(false);
  });

  it('warns and captions over budget', () => {
    const model = buildHorizonBudgetPaceModel(trip(), [expense(15000)]);
    expect(model.hasBudget).toBe(true);
    expect(model.warn).toBe(true);
    expect(model.fraction).toBe(1);
    expect(model.caption).toMatch(/over budget$/);
  });

  it('builds left · per-day caption when under budget', () => {
    const model = buildHorizonBudgetPaceModel(
      trip({
        startDate: '2026-11-01',
        endDate: '2026-12-31',
      }),
      [expense(2000)],
    );
    expect(model.hasBudget).toBe(true);
    expect(model.warn).toBe(false);
    expect(model.pill).toMatch(/% used/);
    expect(model.caption).toMatch(/left/);
  });
});

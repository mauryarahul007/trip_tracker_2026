import { describe, expect, it } from 'vitest';
import { itinerarySyncMessage, syncItineraryFromExpenses } from './itineraryFromExpenses';
import type { Expense, ItineraryItem } from '../types';

const expense = (id: string, patch: Partial<Expense> = {}) =>
  ({ id, tripId: 't', title: `Bill ${id}`, amount: 100, category: 'cat-food', date: '2026-01-02', ...patch }) as Expense;

const sync = (expenses: Expense[], existing: ItineraryItem[] = []) =>
  syncItineraryFromExpenses({ expenses, existing, tripId: 't', now: 5 });

describe('syncItineraryFromExpenses', () => {
  it('builds one stop per eligible expense', () => {
    const r = sync([
      expense('a'),
      expense('b', { deletedAt: 1 }),
      expense('c', { isSettlement: true }),
      expense('d', { approvalStatus: 'pending_approval' }),
    ]);
    expect(r.added).toBe(1);
    expect(r.activities[0]).toMatchObject({ linkedExpenseId: 'a', category: 'food', costEstimate: 100 });
  });

  it('keeps manual stops and user edits on refresh, and removes orphans', () => {
    const manual = { id: 'm', tripId: 't', date: '2026-01-01', title: 'Walk' } as ItineraryItem;
    const first = sync([expense('a'), expense('b')], [manual]).activities;
    const edited = first.map((i) => (i.linkedExpenseId === 'a' ? { ...i, completed: true, time: '09:00' } : i));

    const r = sync([expense('a', { amount: 250 })], edited);
    expect([r.added, r.updated, r.removed]).toEqual([0, 1, 1]);
    expect(r.activities[0]).toBe(manual);
    expect(r.activities[1]).toMatchObject({ completed: true, time: '09:00', costEstimate: 250 });
  });

  it('reports no change on a second run', () => {
    const first = sync([expense('a')]).activities;
    const r = sync([expense('a')], first);
    expect(itinerarySyncMessage(r)).toBe('Plan is up to date');
  });

  it('gives two builds the same stop id', () => {
    expect(sync([expense('a')]).activities[0].id).toBe('x-a');
  });

  it('keeps a removed stop removed on refresh and brings it back on build', () => {
    const gone = { ...sync([expense('a')]).activities[0], deletedAt: 9 };
    const refreshed = sync([expense('a')], [gone]);
    expect([refreshed.activities.length, refreshed.writes.length]).toEqual([0, 0]);
    const rebuilt = syncItineraryFromExpenses({ expenses: [expense('a')], existing: [gone], tripId: 't', now: 10, revive: true });
    expect(rebuilt.added).toBe(1);
    expect(rebuilt.activities[0].deletedAt).toBeUndefined();
  });

  it('brings a stop back when its expense comes back', () => {
    const removed = sync([], sync([expense('a')]).activities);
    expect(removed.writes[0].deletedAt).toBe(5);
    expect(sync([expense('a')], removed.writes).activities[0].id).toBe('x-a');
  });

  it('leaves personal expenses off the shared plan', () => {
    expect(sync([expense('a', { excludeFromTotals: true })]).activities).toEqual([]);
  });
});

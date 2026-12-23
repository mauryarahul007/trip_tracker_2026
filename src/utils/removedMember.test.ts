import { describe, expect, it } from 'vitest';
import { calculateSettlements, isMemberOnExpense, REMOVED_MEMBER } from './settlement';
import type { Expense, Member, Trip } from '../types';

// Two bills still split with someone who was removed: B paid them, and had netted that into what B paid A.
const trip = { id: 't', memberIds: ['a', 'b'], simplifyDebts: true } as Trip;
const members = { a: { id: 'a', name: 'Asha' }, b: { id: 'b', name: 'Bala' } } as unknown as Record<string, Member>;
const bill = (id: string, paidBy: string, amount: number, shares: Record<string, number>) =>
  ({ id, tripId: 't', title: id, amount, paidBy, splitMemberIds: Object.keys(shares), resolvedShares: shares, category: 'cat-misc', date: '2026-08-14' }) as unknown as Expense;
const expenses = [
  bill('flight', 'a', 4000, { a: 2000, b: 2000 }),
  bill('food', 'b', 4000, { b: 2000, gone: 2000 }),
];

describe('a removed member who is still on bills', () => {
  for (const simplifyDebts of [true, false]) {
    it(`still owes their share (simplify ${simplifyDebts})`, () => {
      const r = calculateSettlements(trip, members, expenses, [], { simplifyDebts });
      expect(r.balances.map((b) => [b.name, b.balance])).toEqual([['Asha', 2000], ['Bala', 0], [REMOVED_MEMBER, -2000]]);
      expect(r.transfers.reduce((sum, t) => sum + t.amount, 0)).toBeGreaterThan(0);
    });
  }

  it('is left out when their share nets to nothing', () => {
    const own = [bill('solo', 'gone', 100, { gone: 100 })];
    expect(calculateSettlements(trip, members, own).balances).toHaveLength(2);
  });

  it('counts as on a bill, so deleting is blocked', () => {
    expect(isMemberOnExpense('gone', expenses[1])).toBe(true);
    expect(isMemberOnExpense('gone', expenses[0])).toBe(false);
  });
});

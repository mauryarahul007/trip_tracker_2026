import { describe, expect, it } from 'vitest';
import { horizonRowImpactLabel, horizonSettleOrder, rowImpact } from './rowImpact';

describe('rowImpact', () => {
  it('returns not involved when me is null', () => {
    expect(rowImpact({ amount: 90, paidBy: 'a', resolvedShares: { a: 30, b: 30, c: 30 } }, null)).toEqual({
      net: 0,
      involved: false,
    });
  });

  it('you lent when you paid beyond your share', () => {
    const impact = rowImpact(
      { amount: 90, paidBy: 'me', resolvedShares: { me: 30, a: 30, b: 30 } },
      'me',
    );
    expect(impact).toEqual({ net: 60, involved: true });
    expect(horizonRowImpactLabel(impact, (n) => `₹${n.toFixed(2)}`)).toEqual({
      text: 'you lent ₹60.00',
      tone: 'lent',
    });
  });

  it('you owe when someone else paid and you share', () => {
    const impact = rowImpact(
      { amount: 300, paidBy: 'a', resolvedShares: { me: 150, a: 150 } },
      'me',
    );
    expect(impact).toEqual({ net: -150, involved: true });
    expect(horizonRowImpactLabel(impact, (n) => `₹${n.toFixed(2)}`)).toEqual({
      text: 'you owe ₹150.00',
      tone: 'owe',
    });
  });

  it('not involved when neither paid nor share', () => {
    const impact = rowImpact(
      { amount: 100, paidBy: 'a', resolvedShares: { a: 50, b: 50 } },
      'me',
    );
    expect(impact.involved).toBe(false);
    expect(horizonRowImpactLabel(impact, (n) => String(n))?.text).toBe('not involved');
  });

  it('uses multi-payer shares when present', () => {
    const impact = rowImpact(
      {
        amount: 100,
        paidBy: 'a',
        paidByShares: { me: 40, a: 60 },
        resolvedShares: { me: 50, a: 50 },
      },
      'me',
    );
    expect(impact).toEqual({ net: -10, involved: true });
  });

  it('hides label when even', () => {
    const impact = rowImpact(
      { amount: 100, paidBy: 'me', resolvedShares: { me: 100 } },
      'me',
    );
    expect(impact.net).toBe(0);
    expect(horizonRowImpactLabel(impact, (n) => String(n))).toBeNull();
  });
});

describe('horizonSettleOrder', () => {
  it('orders to-me, from-me, then others', () => {
    const rows = [
      { fromMemberId: 'x', toMemberId: 'y', id: 'other' },
      { fromMemberId: 'me', toMemberId: 'a', id: 'fromMe' },
      { fromMemberId: 'b', toMemberId: 'me', id: 'toMe' },
    ];
    expect(horizonSettleOrder(rows, 'me').map((r) => r.id)).toEqual(['toMe', 'fromMe', 'other']);
  });
});

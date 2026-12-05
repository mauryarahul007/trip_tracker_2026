import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { SpendWhoOwesSection } from './SpendWhoOwesSection';
import type { Expense, Member, Trip } from '../types';

const members = {
  s: { id: 's', name: 'Suyog' },
  r: { id: 'r', name: 'Rahul' },
} as unknown as Record<string, Member>;

const payment = (id: string, date: string, amount: number, from: string, to: string, note: string) =>
  ({
    id,
    tripId: 't',
    title: `Settlement: ${from} ➔ ${to} — ${note}`,
    amount,
    date,
    createdAt: Date.parse(date),
    paidBy: from,
    splitMemberIds: [to],
    resolvedShares: { [to]: amount },
    isSettlement: true,
  }) as unknown as Expense;

describe('SpendWhoOwesSection paid list', () => {
  it('gives every payment its own row, newest first, even between the same two people', () => {
    const html = renderToStaticMarkup(
      <SpendWhoOwesSection
        trip={{ id: 't', memberIds: ['s', 'r'], baseCurrency: 'INR' } as unknown as Trip}
        members={members}
        groups={[]}
        filteredExpenses={[
          payment('a', '2026-10-19', 50983.07, 's', 'r', 'UPI'),
          payment('b', '2026-10-26', 2101, 's', 'r', 'UPI Google Pay'),
          payment('c', '2026-10-25', 400, 'r', 's', 'Cash'),
        ]}
        currencySymbol="₹"
        hasActiveFilters={false}
        open
        onReviewExpense={() => {}}
      />,
    );
    expect(html.match(/is-paid-row is-clickable/g)).toHaveLength(3);
    const text = html.replace(/<[^>]+>/g, ' ');
    expect(text).toContain('50,983.07');
    expect(text).toContain('2,101.00');
    expect(text).not.toContain('53,084.07');
    expect(text.indexOf('UPI Google Pay')).toBeLessThan(text.indexOf('Cash'));
    expect(text.indexOf('Cash')).toBeLessThan(text.indexOf('50,983.07'));
  });
});

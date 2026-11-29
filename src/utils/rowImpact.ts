import type { Expense } from '../types';

/**
 * What one expense means for me (Horizon Spend rows) — port of Flutter
 * `rowImpact` in expense_list_logic.dart. [net] is paid minus share;
 * [involved] is false when I neither paid nor share.
 */
export function rowImpact(
  e: Pick<Expense, 'resolvedShares' | 'paidByShares' | 'paidBy' | 'amount'>,
  me: string | null | undefined,
): { net: number; involved: boolean } {
  if (!me) return { net: 0, involved: false };
  const share = e.resolvedShares[me] ?? 0;
  const multi = e.paidByShares;
  const paid =
    multi != null && Object.keys(multi).length > 0
      ? (multi[me] ?? 0)
      : e.paidBy === me
        ? e.amount
        : 0;
  const involved = Math.abs(share) > 0.005 || Math.abs(paid) > 0.005;
  return {
    net: Number((paid - share).toFixed(2)),
    involved,
  };
}

/** Horizon Spend personal line copy — null when even / refund / settlement / no me. */
export function horizonRowImpactLabel(
  impact: { net: number; involved: boolean },
  formatAmount: (n: number) => string,
): { text: string; tone: 'lent' | 'owe' | 'muted' } | null {
  if (!impact.involved) return { text: 'not involved', tone: 'muted' };
  if (impact.net > 0.005) return { text: `you lent ${formatAmount(impact.net)}`, tone: 'lent' };
  if (impact.net < -0.005) return { text: `you owe ${formatAmount(-impact.net)}`, tone: 'owe' };
  return null;
}

/** Flutter `horizonSettleOrder`: payments to me first, then mine, then others. */
export function horizonSettleOrder<T extends { fromMemberId: string; toMemberId: string }>(
  transfers: T[],
  me: string | null | undefined,
): T[] {
  const rank = (t: T) =>
    me != null && t.toMemberId === me ? 0 : me != null && t.fromMemberId === me ? 1 : 2;
  return [...transfers].sort((a, b) => rank(a) - rank(b));
}

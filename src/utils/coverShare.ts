/**
 * Moving a leaving member's balance to other people (flag enableCoverOnRemove). Old bills stay as they are: each
 * move is recorded as a settlement entry. Mirrors Flutter domain/logic/cover_share.dart.
 */
export type CoverMove = { fromId: string; toId: string; amount: number };

/** Name given to a deleted person who is put back so their balance can be settled. */
export const FORMER_MEMBER = 'Former member';

/** One entry recorded with a deleted person: `from` pays `to`. */
export type RemovedEntry = { from: string; to: string; amount: number; title: string };

/** 'keep' leaves the balance with them; 'split' shares it among everyone else; otherwise one member's id. */
export type CoverChoice = 'keep' | 'split' | string;

/**
 * The entries that bring [leaverId]'s [balance] to zero. Negative balance: they owe, and each taker takes on part
 * of that debt. Positive: they are owed, and each taker takes over part of it. "from" is the entry's payer.
 */
export function planCover(leaverId: string, balance: number, takerIds: string[]): CoverMove[] {
  const total = Math.round(Math.abs(balance) * 100);
  const takers = takerIds.filter((id) => id !== leaverId);
  if (total === 0 || takers.length === 0) return [];
  const each = Math.floor(total / takers.length);
  const spare = total - each * takers.length;
  return takers
    .map((id, i) => {
      const amount = (each + (i < spare ? 1 : 0)) / 100;
      return balance < 0 ? { fromId: leaverId, toId: id, amount } : { fromId: id, toId: leaverId, amount };
    })
    .filter((m) => m.amount > 0);
}

export const coverNote = (balance: number, takerName: string, leaverName: string) =>
  balance < 0 ? `${takerName} covers ${leaverName}'s share` : `${takerName} takes over what ${leaverName} is owed`;

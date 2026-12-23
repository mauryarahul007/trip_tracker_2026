import { describe, expect, it } from 'vitest';
import { coverNote, planCover } from './coverShare';

describe('planCover', () => {
  it('moves what a member owes onto one taker, as payer', () => {
    expect(planCover('b', -2000, ['a'])).toEqual([{ fromId: 'b', toId: 'a', amount: 2000 }]);
  });
  it('hands what a member is owed to the taker', () => {
    expect(planCover('b', 500, ['a'])).toEqual([{ fromId: 'a', toId: 'b', amount: 500 }]);
  });
  it('splits to the cent', () => {
    const moves = planCover('x', -100, ['a', 'b', 'c', 'x']);
    expect(moves.map((m) => m.amount)).toEqual([33.34, 33.33, 33.33]);
  });
  it('does nothing when square or alone, and names both people', () => {
    expect(planCover('b', 0, ['a'])).toEqual([]);
    expect(planCover('b', -5, ['b'])).toEqual([]);
    expect(coverNote(-5, 'Asha', 'Bala')).toBe("Asha covers Bala's share");
  });
});

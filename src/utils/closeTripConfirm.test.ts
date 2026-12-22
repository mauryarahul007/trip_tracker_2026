import { describe, expect, it, vi } from 'vitest';
import { closeTripConfirm } from './closeTripConfirm';
import { formatDate } from './dateRange';

const open = { isFullySettled: false, totalOutstanding: 500, transferCount: 1, unsettledMemberCount: 2 };

describe('closeTripConfirm', () => {
  it('confirms plainly when settled', () => {
    const close = vi.fn();
    const req = closeTripConfirm({ ...open, isFullySettled: true }, '₹', close);
    expect(req.confirmLabel).toBe('Close Trip');
    req.onConfirm();
    expect(close).toHaveBeenCalled();
  });

  it('offers review first when money is still owed', () => {
    const close = vi.fn();
    const review = vi.fn();
    const req = closeTripConfirm(open, '₹', close, review);
    req.onConfirm();
    expect(review).toHaveBeenCalled();
    expect(close).not.toHaveBeenCalled();
    expect(req.message).toContain('2 members');
  });
});

describe('formatDate', () => {
  it('spells out an ISO date and leaves anything else alone', () => {
    expect(formatDate('2026-12-22')).toBe('22 Dec 2026');
    expect(formatDate('')).toBe('');
  });
});

import { describe, expect, it } from 'vitest';
import { reconcileServerBudget } from './tripBudgetSync';

describe('reconcileServerBudget', () => {
  it('uses the server budget, so a cleared browser or new device gets it back', () => {
    expect(reconcileServerBudget(50000, undefined, false)).toEqual({ budget: 50000, upload: false });
    expect(reconcileServerBudget(50000, 30000, true)).toEqual({ budget: 50000, upload: false });
  });

  it('uploads a budget that only lived in this browser, once', () => {
    expect(reconcileServerBudget(undefined, 30000, false)).toEqual({ budget: 30000, upload: true });
  });

  it('after the hand-over, an empty server budget means it was cleared', () => {
    expect(reconcileServerBudget(undefined, 30000, true)).toEqual({ budget: undefined, upload: false });
  });

  it('an edit that has not reached the server yet wins and is sent again', () => {
    expect(reconcileServerBudget(50000, 42000, true, true)).toEqual({ budget: 42000, upload: true });
    expect(reconcileServerBudget(50000, undefined, true, true)).toEqual({ budget: undefined, upload: true });
  });

  it('nothing anywhere stays empty', () => {
    expect(reconcileServerBudget(undefined, undefined, false)).toEqual({ budget: undefined, upload: false });
  });
});

import { describe, expect, it } from 'vitest';
import {
  showNotesNavTab,
  visibleTripTabs,
  calmDockTabs,
  horizonDockTabs,
  horizonDockTabFor,
} from './tripTabs';

describe('visible trip tabs', () => {
  it('matches the bottom bar: summary, expenses, members, then notes', () => {
    expect(visibleTripTabs({ isChatFirstNav: false, showNotesTab: true })).toEqual([
      'expenses', 'ledger', 'members', 'notes',
    ]);
  });

  it('puts chat first when that nav is on, and omits notes when the bar does', () => {
    expect(visibleTripTabs({ isChatFirstNav: true, showNotesTab: false })).toEqual([
      'chat', 'expenses', 'ledger', 'members',
    ]);
  });

  it('keeps a notes tab when chat needs a home and chat-first nav is off', () => {
    expect(showNotesNavTab({
      isNotesEnabled: false,
      isPassesEnabled: false,
      isTripChatEnabled: true,
      isChatFirstNav: false,
    })).toBe(true);
    expect(showNotesNavTab({
      isNotesEnabled: false,
      isPassesEnabled: false,
      isTripChatEnabled: true,
      isChatFirstNav: true,
    })).toBe(false);
  });
});

describe('Horizon / Calm docks', () => {
  it('Calm dock is Balances, Spend, Activity, Chat?, Hub', () => {
    expect(calmDockTabs({ chatEnabled: true })).toEqual([
      'expenses', 'ledger', 'activity', 'chat', 'hub',
    ]);
    expect(calmDockTabs({ chatEnabled: false })).toEqual([
      'expenses', 'ledger', 'activity', 'hub',
    ]);
  });

  it('Horizon dock drops Activity (header bell) and keeps centre Add outside the list', () => {
    expect(horizonDockTabs({ chatEnabled: true })).toEqual([
      'expenses', 'ledger', 'chat', 'hub',
    ]);
    expect(horizonDockTabs({ chatEnabled: false })).toEqual([
      'expenses', 'ledger', 'hub',
    ]);
  });

  it('Horizon lights Hub for Members, Notes and Activity', () => {
    expect(horizonDockTabFor('members')).toBe('hub');
    expect(horizonDockTabFor('notes')).toBe('hub');
    expect(horizonDockTabFor('activity')).toBe('hub');
    expect(horizonDockTabFor('ledger')).toBe('ledger');
  });
});

import { describe, expect, it } from 'vitest';
import { tripStub } from './tripStub';

const item = (completed: boolean) => ({ id: 'i', text: 'x', completed, createdAt: 0, updatedAt: 0 });

describe('tripStub', () => {
  it('shows packing progress for an upcoming trip and stamps Ready when done', () => {
    expect(tripStub({ memberIds: [], checklist: [item(true), item(false)] }, 'Upcoming', undefined)).toEqual({
      label: '1/2 packed',
      stamp: null,
    });
    expect(tripStub({ memberIds: [], checklist: [item(true)] }, 'Upcoming', undefined)?.stamp).toBe('Ready');
  });

  it('stamps a past settled trip only', () => {
    expect(tripStub({ memberIds: ['a', 'b'] }, 'Past', 0)).toEqual({ label: '2 travelers · All closed', stamp: 'Settled' });
    expect(tripStub({ memberIds: ['a'] }, 'Past', -5)).toBeNull();
    expect(tripStub({ memberIds: ['a'] }, 'Past', undefined)).toBeNull();
  });

  it('is empty for an active trip or an upcoming one without a checklist', () => {
    expect(tripStub({ memberIds: [] }, 'Active', 0)).toBeNull();
    expect(tripStub({ memberIds: [] }, 'Upcoming', 0)).toBeNull();
  });
});

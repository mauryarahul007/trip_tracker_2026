import { describe, it, expect } from 'vitest';
import { cleanJoinCode } from './joinCode';

describe('cleanJoinCode', () => {
  it('uppercases and drops spaces and dashes', () => {
    expect(cleanJoinCode(' ab3-9 kz ')).toBe('AB39KZ');
  });

  it('keeps at most six characters', () => {
    expect(cleanJoinCode('ABCDEFGH')).toBe('ABCDEF');
  });

  it('reads the code out of a pasted invite link', () => {
    expect(cleanJoinCode('https://example.com/trip_tracker_2026/join/xy72qp?ref=a')).toBe('XY72QP');
  });
});

import { describe, expect, it } from 'vitest';
import { isDayKeyCollapsed } from './dayCollapse';

describe('isDayKeyCollapsed', () => {
  it('keeps days revealed after Collapse all collapsed', () => {
    expect(isDayKeyCollapsed({}, true, '2026-01-01', false)).toBe(true);
  });

  it('lets a single day tap override the bulk choice', () => {
    expect(isDayKeyCollapsed({ '2026-01-01': false }, true, '2026-01-01', false)).toBe(false);
  });

  it('uses the default until a bulk toggle happens', () => {
    expect(isDayKeyCollapsed({}, null, '2026-01-01', true)).toBe(true);
    expect(isDayKeyCollapsed({}, null, '2026-01-01', false)).toBe(false);
  });
});

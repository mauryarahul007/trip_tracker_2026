import { describe, expect, it } from 'vitest';
import { categoryTint } from './categoryTint';

describe('categoryTint', () => {
  it('maps the built-in ids', () => {
    expect(categoryTint('cat-food')).toBe('peach');
    expect(categoryTint('cat-stay')).toBe('sky');
    expect(categoryTint('cat-travel')).toBe('mint');
    expect(categoryTint('cat-shopping')).toBe('butter');
    expect(categoryTint('cat-activities')).toBe('lilac');
    expect(categoryTint('cat-misc')).toBeNull();
  });

  it('prefers the name, and returns null for an unknown custom category', () => {
    expect(categoryTint('c-123', 'Taxi rides')).toBe('mint');
    expect(categoryTint('c-123', 'Zorbing')).toBeNull();
    expect(categoryTint()).toBeNull();
  });
});

import { describe, expect, it } from 'vitest';
import { splitMoneyDisplay } from './moneyText';

describe('splitMoneyDisplay', () => {
  it('splits decimals for dimming', () => {
    expect(splitMoneyDisplay('₹ 1,200.00')).toEqual({ whole: '₹ 1,200', fraction: '.00' });
    expect(splitMoneyDisplay('1,234.5')).toEqual({ whole: '1,234', fraction: '.5' });
  });

  it('leaves zero-decimal amounts whole', () => {
    expect(splitMoneyDisplay('¥ 1,200')).toEqual({ whole: '¥ 1,200', fraction: null });
  });

  it('ignores dots that are not decimal tails', () => {
    expect(splitMoneyDisplay('v1.2.3')).toEqual({ whole: 'v1.2.3', fraction: null });
  });
});

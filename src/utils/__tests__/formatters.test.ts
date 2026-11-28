import { describe, it, expect } from 'vitest';
import { formatAxisCurrency, getCurrencySymbol } from '../formatters';

describe('formatAxisCurrency', () => {
  const sym = getCurrencySymbol();

  it('formats values below 1000 without k suffix', () => {
    expect(formatAxisCurrency(0)).toBe(`${sym}0`);
    expect(formatAxisCurrency(750)).toBe(`${sym}750`);
  });

  it('formats values >= 1000 with compact k suffix', () => {
    expect(formatAxisCurrency(1000)).toBe(`${sym}1k`);
    expect(formatAxisCurrency(20000)).toBe(`${sym}20k`);
    expect(formatAxisCurrency(1550)).toBe(`${sym}1.6k`);
    expect(formatAxisCurrency(-2500)).toBe(`${sym}-2.5k`);
  });
});

import { describe, it, expect, afterEach } from 'vitest';
import { formatAxisCurrency, formatCurrency, getCurrencySymbol } from '../formatters';
import { APP_CONFIG } from '../../config/appConfig';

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

describe('formatCurrency', () => {
  const originalDigits = APP_CONFIG.currencyFractionDigits;

  afterEach(() => {
    APP_CONFIG.currencyFractionDigits = originalDigits;
  });

  it('uses 2 decimal digits by default', () => {
    APP_CONFIG.currencyFractionDigits = undefined;
    expect(formatCurrency(1234.5)).toBe('$1,234.50');
  });

  it('respects APP_CONFIG.currencyFractionDigits when set to 0', () => {
    APP_CONFIG.currencyFractionDigits = 0;
    expect(formatCurrency(1234.5)).toBe('$1,235');
  });

  it('allows per-call option overrides', () => {
    APP_CONFIG.currencyFractionDigits = 0;
    expect(formatCurrency(1234.5, { minimumFractionDigits: 2, maximumFractionDigits: 2 })).toBe('$1,234.50');
  });
});

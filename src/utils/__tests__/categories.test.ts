import { describe, it, expect } from 'vitest';
import { getCategoryColor, DEFAULT_CATEGORIES, CATEGORY_COLOR_PALETTE } from '../categories';

describe('Category System - getCategoryColor()', () => {
  it('returns exact predefined color for known categories', () => {
    expect(getCategoryColor('Salary & Wages')).toBe(DEFAULT_CATEGORIES['Salary & Wages'].color);
    expect(getCategoryColor('Childcare & Daycare')).toBe(DEFAULT_CATEGORIES['Childcare & Daycare'].color);
    expect(getCategoryColor('Groceries & Food')).toBe(DEFAULT_CATEGORIES['Groceries & Food'].color);
  });

  it('consistently hashes unknown categories to a palette color', () => {
    const color = getCategoryColor('Unknown Custom Category');
    expect(CATEGORY_COLOR_PALETTE).toContain(color);
    expect(getCategoryColor('Unknown Custom Category')).toBe(color);
  });
});

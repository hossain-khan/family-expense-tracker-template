import { describe, it, expect, vi, beforeEach } from 'vitest';
import { categorizeTransaction, getCustomRules, saveCustomRules } from '../categorizer';
import { CategoryRule } from '../../types/finance';

describe('Rule Engine - categorizeTransaction()', () => {
  it('categorizes payroll deposits as Salary & Wages income', () => {
    const result = categorizeTransaction('Primary Payroll Direct Deposit', 4200, true);
    expect(result.category).toBe('Salary & Wages');
    expect(result.type).toBe('income');
  });

  it('categorizes daycare payments as Childcare & Daycare expense', () => {
    const result = categorizeTransaction('Sunshine Childcare Daycare', 1250, false);
    expect(result.category).toBe('Childcare & Daycare');
    expect(result.type).toBe('expense');
  });

  it('handles declarative amount-conditional rules (minAmount / maxAmount)', () => {
    const autoResult = categorizeTransaction('Family Insurance Bundle', 225, false);
    expect(autoResult.category).toBe('Auto & Car Insurance');
    expect(autoResult.type).toBe('expense');

    const homeResult = categorizeTransaction('Family Insurance Bundle', 120, false);
    expect(homeResult.category).toBe('Home & Property Insurance');
    expect(homeResult.type).toBe('expense');
  });

  it('categorizes common household merchants (groceries, retail, travel, transfers)', () => {
    expect(categorizeTransaction('Fresh Market Supermarket', 184.6, false).category).toBe('Groceries & Food');
    expect(categorizeTransaction('Amazon Marketplace', 89.5, false).category).toBe('Shopping & Retail');
    expect(categorizeTransaction('Mountain Lodge Hotel', 340, false).category).toBe('Travel & Vacation');
    expect(categorizeTransaction('Credit Card Payment', 1200, false)).toEqual({
      category: 'Credit Card Payment',
      type: 'transfer',
    });
  });

  it('prioritizes custom user-defined rules over system defaults', () => {
    const customRules = [
      {
        id: 'custom-1',
        pattern: 'CORNER COFFEE',
        category: 'Coffee & Treats',
        type: 'expense' as const,
        matchType: 'contains' as const,
        priority: 1,
        source: 'custom' as const,
      },
    ];

    const result = categorizeTransaction('Corner Coffee Roasters', 8.5, false, customRules);
    expect(result.category).toBe('Coffee & Treats');
  });

  it('supports exact, startsWith, regex, and safely ignores invalid regex rules', () => {
    const customRules: CategoryRule[] = [
      {
        id: 'exact-1',
        pattern: 'HOA DUES',
        category: 'Home Maintenance',
        type: 'expense',
        matchType: 'exact',
        priority: 1,
      },
      {
        id: 'starts-1',
        pattern: 'CITY WATER',
        category: 'Electricity & Water',
        type: 'expense',
        matchType: 'startsWith',
        priority: 2,
      },
      {
        id: 'regex-1',
        pattern: '^uber\\s+(eats|trip)',
        category: 'Transit & Rideshare',
        type: 'expense',
        matchType: 'regex',
        priority: 3,
      },
      {
        id: 'bad-regex',
        pattern: '[unclosed(',
        category: 'Shopping & Retail',
        type: 'expense',
        matchType: 'regex',
        priority: 1,
      },
    ];

    expect(categorizeTransaction('HOA DUES', 150, false, customRules).category).toBe('Home Maintenance');
    expect(categorizeTransaction('HOA DUES EXTRA', 150, false, customRules).category).toBe('Uncategorized Expense');
    expect(categorizeTransaction('City Water Utility #42', 80, false, customRules).category).toBe(
      'Electricity & Water'
    );
    expect(categorizeTransaction('Uber Trip Downtown', 24, false, customRules).category).toBe('Transit & Rideshare');
  });

  it('falls back to Salary & Wages for unmatched income and Uncategorized Expense for unmatched expenses', () => {
    expect(categorizeTransaction('Unknown Incoming Wire', 500, true)).toEqual({
      category: 'Salary & Wages',
      type: 'income',
    });
    expect(categorizeTransaction('Completely Unknown Merchant', 25, false)).toEqual({
      category: 'Uncategorized Expense',
      type: 'expense',
    });
  });
});

describe('Custom rules persistence (localStorage)', () => {
  const store = new Map<string, string>();

  beforeEach(() => {
    store.clear();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, String(value)),
      removeItem: (key: string) => store.delete(key),
      clear: () => store.clear(),
    });
  });

  it('saves and retrieves custom rules from localStorage', () => {
    const rules: CategoryRule[] = [
      {
        id: 'r1',
        pattern: 'LOCAL BAKERY',
        category: 'Groceries & Food',
        type: 'expense',
        matchType: 'contains',
        priority: 5,
        source: 'custom',
      },
    ];

    saveCustomRules(rules);
    expect(getCustomRules()).toEqual(rules);
  });

  it('returns an empty array when stored JSON is invalid', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    localStorage.setItem('fet_v1_custom_rules', '{bad-json');
    expect(getCustomRules()).toEqual([]);
    errorSpy.mockRestore();
  });
});

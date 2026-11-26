import { describe, it, expect } from 'vitest';
import { categorizeTransaction } from '../categorizer';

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
});

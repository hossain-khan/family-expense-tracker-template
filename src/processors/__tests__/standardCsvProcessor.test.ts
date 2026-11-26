import { describe, it, expect } from 'vitest';
import { parseStandardCsvText, standardCsvProcessor } from '../standardCsvProcessor';

describe('Standard CSV Processor', () => {
  it('parses signed Amount CSV format with Account column', () => {
    const csvContent = `Date,Description,Amount,Account
2026-03-01,Primary Payroll Direct Deposit,4200.00,Family Checking
2026-03-02,Home Mortgage Payment,-2150.00,Family Checking`;

    const res = parseStandardCsvText(csvContent, 'checking.csv');
    expect(res.processorId).toBe('standard-csv');
    expect(res.accountName).toBe('Family Checking');
    expect(res.transactions).toHaveLength(2);

    expect(res.transactions[0]).toMatchObject({
      date: '2026-03-01',
      description: 'Primary Payroll Direct Deposit',
      amount: 4200,
      type: 'income',
      category: 'Salary & Wages',
      sourceAccount: 'Family Checking',
    });

    expect(res.transactions[1]).toMatchObject({
      date: '2026-03-02',
      description: 'Home Mortgage Payment',
      amount: 2150,
      type: 'expense',
      category: 'Mortgage & Rent',
    });
  });

  it('parses separate Debit and Credit columns', () => {
    const csvContent = `Date,Description,Debit,Credit,Account
2026-03-07,Fresh Market Supermarket,184.60,,Family Rewards Card
2026-03-24,Payment Thank You,,1200.00,Family Rewards Card`;

    const res = parseStandardCsvText(csvContent, 'card.csv');
    expect(res.accountName).toBe('Family Rewards Card');
    expect(res.transactions).toHaveLength(2);

    expect(res.transactions[0]).toMatchObject({
      date: '2026-03-07',
      description: 'Fresh Market Supermarket',
      amount: 184.6,
      type: 'expense',
      category: 'Groceries & Food',
    });

    expect(res.transactions[1]).toMatchObject({
      date: '2026-03-24',
      description: 'Payment Thank You',
      amount: 1200,
      type: 'transfer',
      category: 'Credit Card Payment',
    });
  });

  it('uses optional Category column as fallback when no rule matches', () => {
    const csvContent = `Date,Description,Amount,Account,Category
2026-03-10,Corner Bookshop,-24.99,Family Checking,Education & Activities`;

    const res = parseStandardCsvText(csvContent, 'books.csv');
    expect(res.transactions).toHaveLength(1);
    expect(res.transactions[0].category).toBe('Education & Activities');
  });

  it('generates deterministic IDs and handles same-day duplicate transactions without collision', () => {
    const csvContent = `Date,Description,Amount,Account
2026-03-08,Corner Coffee Roasters,-5.50,Family Rewards Card
2026-03-08,Corner Coffee Roasters,-5.50,Family Rewards Card`;

    const res1 = parseStandardCsvText(csvContent, 'coffee.csv');
    const res2 = parseStandardCsvText(csvContent, 'coffee.csv');

    expect(res1.transactions).toHaveLength(2);
    expect(res1.transactions[0].id).not.toBe(res1.transactions[1].id);
    expect(res1.transactions[0].id).toBe(res2.transactions[0].id);
    expect(res1.transactions[1].id).toBe(res2.transactions[1].id);
  });

  it('returns errors for empty CSV content', () => {
    const res = parseStandardCsvText('', 'empty.csv');
    expect(res.errors).toHaveLength(1);
    expect(res.transactions).toHaveLength(0);
  });

  it('matches .csv files in canProcess()', () => {
    const csvFile = new File(['Date,Description,Amount\n2026-03-01,Test,-10'], 'statement.csv', { type: 'text/csv' });
    const pdfFile = new File(['%PDF-1.4'], 'statement.pdf', { type: 'application/pdf' });

    expect(standardCsvProcessor.canProcess(csvFile)).toBe(true);
    expect(standardCsvProcessor.canProcess(pdfFile)).toBe(false);
  });
});

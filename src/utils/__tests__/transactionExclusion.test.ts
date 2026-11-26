import { describe, it, expect } from 'vitest';
import { Transaction } from '../../types/finance';

describe('Transaction Exclusion Pipeline', () => {
  const sampleTransactions: Transaction[] = [
    {
      id: 'tx-1',
      date: '2026-03-01',
      description: 'Primary Payroll Direct Deposit',
      amount: 4200,
      type: 'income',
      category: 'Salary & Wages',
      sourceAccount: 'Family Checking',
      sourceFile: 'sample-checking.csv',
    },
    {
      id: 'tx-2',
      date: '2026-03-02',
      description: 'One-Time Reimbursement',
      amount: 1500,
      type: 'income',
      category: 'Side & Family Income',
      sourceAccount: 'Family Checking',
      sourceFile: 'sample-checking.csv',
      isExcluded: true,
    },
    {
      id: 'tx-3',
      date: '2026-03-05',
      description: 'Fresh Market Supermarket',
      amount: 150,
      type: 'expense',
      category: 'Groceries & Food',
      sourceAccount: 'Family Rewards Card',
      sourceFile: 'sample-credit-card.csv',
    },
    {
      id: 'tx-4',
      date: '2026-03-06',
      description: 'Off-Budget Transfer',
      amount: 1000,
      type: 'expense',
      category: 'Shopping & Retail',
      sourceAccount: 'Family Rewards Card',
      sourceFile: 'sample-credit-card.csv',
      isExcluded: true,
    },
  ];

  it('filters out excluded transactions when computing active totals', () => {
    const activeTx = sampleTransactions.filter(t => !t.isExcluded);
    expect(activeTx).toHaveLength(2);

    const totalIncome = activeTx.filter(t => t.type === 'income').reduce((acc, t) => acc + t.amount, 0);
    const totalExpense = activeTx.filter(t => t.type === 'expense').reduce((acc, t) => acc + t.amount, 0);

    expect(totalIncome).toBe(4200);
    expect(totalExpense).toBe(150);
  });

  it('allows toggling isExcluded flag dynamically', () => {
    let tx = { ...sampleTransactions[0], isExcluded: false };
    expect(tx.isExcluded).toBe(false);

    tx = { ...tx, isExcluded: true };
    expect(tx.isExcluded).toBe(true);

    const active = [tx, sampleTransactions[2]].filter(t => !t.isExcluded);
    expect(active).toHaveLength(1);
    expect(active[0].id).toBe('tx-3');
  });
});

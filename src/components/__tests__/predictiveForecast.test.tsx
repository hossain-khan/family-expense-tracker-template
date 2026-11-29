import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { PredictiveForecastPage } from '../PredictiveForecastPage';
import { Transaction } from '../../types/finance';

const transactions: Transaction[] = [
  // Month 1 (2026-01): Income $4000, Expenses $2000
  {
    id: 'm1-inc',
    date: '2026-01-01',
    description: 'Payroll',
    amount: 4000,
    type: 'income',
    category: 'Salary & Wages',
    sourceAccount: 'Checking',
    sourceFile: 'jan.csv',
  },
  {
    id: 'm1-exp',
    date: '2026-01-10',
    description: 'Rent',
    amount: 2000,
    type: 'expense',
    category: 'Mortgage & Rent',
    sourceAccount: 'Checking',
    sourceFile: 'jan.csv',
  },
  // Month 2 (2026-02): Income $6000, Expenses $3000
  {
    id: 'm2-inc',
    date: '2026-02-01',
    description: 'Payroll',
    amount: 6000,
    type: 'income',
    category: 'Salary & Wages',
    sourceAccount: 'Checking',
    sourceFile: 'feb.csv',
  },
  {
    id: 'm2-exp',
    date: '2026-02-10',
    description: 'Rent',
    amount: 2000,
    type: 'expense',
    category: 'Mortgage & Rent',
    sourceAccount: 'Checking',
    sourceFile: 'feb.csv',
  },
  {
    id: 'm2-groc',
    date: '2026-02-15',
    description: 'Market',
    amount: 1000,
    type: 'expense',
    category: 'Groceries & Food',
    sourceAccount: 'Checking',
    sourceFile: 'feb.csv',
  },
];

describe('PredictiveForecastPage', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      }
    );
  });

  it('computes 1M, 3M, and 12M projections from historical monthly averages', () => {
    render(<PredictiveForecastPage transactions={transactions} />);

    // Across 2 months: avg income = $5,000, avg expenses = $2,500, avg net savings = $2,500 (50%)
    expect(screen.getByText('Projected Income (1M)')).toBeInTheDocument();
    expect(screen.getByText('$5,000.00')).toBeInTheDocument();
    expect(screen.getAllByText('$2,500.00').length).toBeGreaterThanOrEqual(2);

    // Switch to Quarter (3M): income = $15,000, expenses = $7,500
    fireEvent.click(screen.getByRole('button', { name: 'Quarter (3M)' }));
    expect(screen.getByText('Projected Income (3M)')).toBeInTheDocument();
    expect(screen.getByText('$15,000.00')).toBeInTheDocument();
    expect(screen.getAllByText('$7,500.00').length).toBeGreaterThanOrEqual(2);

    // Switch to Annual (12M): income = $60,000, expenses = $30,000
    fireEvent.click(screen.getByRole('button', { name: 'Annual (12M)' }));
    expect(screen.getByText('Projected Income (12M)')).toBeInTheDocument();
    expect(screen.getByText('$60,000.00')).toBeInTheDocument();
    expect(screen.getAllByText('$30,000.00').length).toBeGreaterThanOrEqual(2);
  });

  it('recalculates projections when toggling baseline historical months', () => {
    render(<PredictiveForecastPage transactions={transactions} />);

    // Deselect Feb 2026 -> only Jan 2026 remains (income $4,000, expenses $2,000)
    fireEvent.click(screen.getByRole('button', { name: /Feb 2026/i }));
    expect(screen.getByText('(1 of 2 selected)')).toBeInTheDocument();
    expect(screen.getByText('$4,000.00')).toBeInTheDocument();

    // Select All Months restores both months
    fireEvent.click(screen.getByRole('button', { name: 'All Months' }));
    expect(screen.getByText('(2 of 2 selected)')).toBeInTheDocument();
    expect(screen.getByText('$5,000.00')).toBeInTheDocument();
  });
});

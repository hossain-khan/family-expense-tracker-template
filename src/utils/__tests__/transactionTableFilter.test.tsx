import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { TransactionTable } from '../../components/TransactionTable';
import { Transaction, TransactionType } from '../../types/finance';

vi.mock('lucide-react', () => {
  const MockIcon = (props: Record<string, unknown>) =>
    React.createElement('span', { 'data-testid': props['data-testid'] || 'icon' });
  return {
    Search: MockIcon,
    ArrowUpDown: MockIcon,
    Plus: MockIcon,
    Trash2: MockIcon,
    Edit3: MockIcon,
    Check: MockIcon,
    Tag: MockIcon,
    SlidersHorizontal: MockIcon,
    X: MockIcon,
    Calendar: MockIcon,
    DollarSign: MockIcon,
    FileText: MockIcon,
    Building2: MockIcon,
    CreditCard: MockIcon,
    UserCheck: MockIcon,
    FileSpreadsheet: MockIcon,
    Eye: MockIcon,
    EyeOff: MockIcon,
  };
});

function makeTx(overrides: Partial<Transaction> & { id: string; date: string; description: string }): Transaction {
  return {
    amount: 50,
    type: 'expense' as TransactionType,
    category: 'Groceries & Food',
    sourceAccount: 'Family Checking',
    sourceFile: 'sample.csv',
    ...overrides,
  };
}

const noop = () => {};
const defaultProps = {
  onUpdateCategory: (_id: string, _cat: string, _type?: TransactionType) => {},
  onEditTransaction: (_tx: Transaction) => {},
  onDeleteTransaction: noop,
  onAddRuleFromDescription: (_desc: string, _cat: string, _type: TransactionType) => {},
  onAddTransaction: (_tx: Omit<Transaction, 'id'>) => {},
  onClearCategoryFilter: noop,
};

describe('TransactionTable filtering & dynamic source pills', () => {
  const transactions: Transaction[] = [
    makeTx({ id: '1', date: '2026-01-01', description: 'Groceries Jan', sourceAccount: 'Family Checking' }),
    makeTx({
      id: '2',
      date: '2026-02-15',
      description: 'Dining Feb',
      category: 'Dining & Takeout',
      sourceAccount: 'Family Rewards Card',
    }),
    makeTx({ id: '3', date: '2026-02-01', description: 'Groceries Feb', sourceAccount: 'Family Checking' }),
    makeTx({ id: '4', date: '2026-03-05', description: 'Groceries Mar', sourceAccount: 'Family Rewards Card' }),
  ];

  it('shows only the selected month transactions when both category and month filters are active', () => {
    render(
      <TransactionTable
        {...defaultProps}
        transactions={transactions}
        selectedCategory="Groceries & Food"
        selectedMonth="2026-02"
      />
    );

    expect(screen.getByText('Groceries Feb')).toBeInTheDocument();
    expect(screen.queryByText('Groceries Jan')).not.toBeInTheDocument();
    expect(screen.queryByText('Groceries Mar')).not.toBeInTheDocument();
    expect(screen.queryByText('Dining Feb')).not.toBeInTheDocument();
  });

  it('dynamically renders source account filter pills and filters by clicked source', () => {
    render(
      <TransactionTable {...defaultProps} transactions={transactions} selectedCategory={null} selectedMonth="all" />
    );

    const cardFilterBtn = screen.getByRole('button', { name: /Family Rewards Card/i });
    fireEvent.click(cardFilterBtn);

    expect(screen.getByText('Dining Feb')).toBeInTheDocument();
    expect(screen.getByText('Groceries Mar')).toBeInTheDocument();
    expect(screen.queryByText('Groceries Jan')).not.toBeInTheDocument();
    expect(screen.queryByText('Groceries Feb')).not.toBeInTheDocument();
  });
});

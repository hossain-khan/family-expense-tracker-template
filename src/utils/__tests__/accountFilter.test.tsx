import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { getAvailableAccounts, filterTransactionsByAccountAndMonth } from '../transactionFilters';
import { Header } from '../../components/Header';
import { TransactionTable } from '../../components/TransactionTable';
import { Transaction, TransactionType } from '../../types/finance';

vi.mock('lucide-react', () => {
  const MockIcon = (props: Record<string, unknown>) =>
    React.createElement('span', { 'data-testid': props['data-testid'] || 'icon' });
  return {
    Sparkles: MockIcon,
    Tag: MockIcon,
    Download: MockIcon,
    Eye: MockIcon,
    EyeOff: MockIcon,
    Calendar: MockIcon,
    LayoutDashboard: MockIcon,
    TrendingUp: MockIcon,
    Users: MockIcon,
    Search: MockIcon,
    ArrowUpDown: MockIcon,
    Plus: MockIcon,
    Trash2: MockIcon,
    Edit3: MockIcon,
    Check: MockIcon,
    SlidersHorizontal: MockIcon,
    X: MockIcon,
    DollarSign: MockIcon,
    FileText: MockIcon,
    Building2: MockIcon,
    CreditCard: MockIcon,
    UserCheck: MockIcon,
    FileSpreadsheet: MockIcon,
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

describe('transactionFilters', () => {
  const transactions: Transaction[] = [
    makeTx({ id: '1', date: '2026-01-10', description: 'Checking Jan', sourceAccount: 'Family Checking' }),
    makeTx({ id: '2', date: '2026-02-12', description: 'Card Feb', sourceAccount: 'Rewards Card' }),
    makeTx({ id: '3', date: '2026-02-20', description: 'Checking Feb', sourceAccount: 'Family Checking' }),
    makeTx({ id: '4', date: '2026-03-01', description: 'Joint Mar', sourceAccount: 'Joint Savings' }),
  ];

  it('returns sorted unique sourceAccount names from getAvailableAccounts()', () => {
    expect(getAvailableAccounts(transactions)).toEqual(['Family Checking', 'Joint Savings', 'Rewards Card']);
  });

  it('filters by all accounts, single account, and combined account + month', () => {
    expect(filterTransactionsByAccountAndMonth(transactions, 'all', 'all')).toHaveLength(4);
    expect(filterTransactionsByAccountAndMonth(transactions, 'Family Checking', 'all').map(t => t.id)).toEqual([
      '1',
      '3',
    ]);
    expect(filterTransactionsByAccountAndMonth(transactions, 'Family Checking', '2026-02').map(t => t.id)).toEqual([
      '3',
    ]);
  });
});

describe('Header account filter dropdown', () => {
  it('renders account dropdown when multiple accounts exist and calls onSelectAccount', () => {
    const onSelectAccount = vi.fn();
    render(
      <Header
        availableAccounts={['Family Checking', 'Rewards Card']}
        selectedAccount="all"
        onSelectAccount={onSelectAccount}
      />
    );

    const select = screen.getByLabelText('Account Filter');
    expect(select).toBeInTheDocument();
    fireEvent.change(select, { target: { value: 'Rewards Card' } });
    expect(onSelectAccount).toHaveBeenCalledWith('Rewards Card');
  });

  it('hides account dropdown when only one account exists', () => {
    render(<Header availableAccounts={['Family Checking']} selectedAccount="all" onSelectAccount={vi.fn()} />);

    expect(screen.queryByLabelText('Account Filter')).not.toBeInTheDocument();
  });
});

describe('TransactionTable selectedAccount sync', () => {
  const transactions: Transaction[] = [
    makeTx({ id: '1', date: '2026-02-01', description: 'Checking Coffee', sourceAccount: 'Family Checking' }),
    makeTx({ id: '2', date: '2026-02-02', description: 'Card Flight', sourceAccount: 'Rewards Card' }),
  ];

  const noop = () => {};
  const defaultProps = {
    onUpdateCategory: (_id: string, _cat: string, _type?: TransactionType) => {},
    onEditTransaction: (_tx: Transaction) => {},
    onDeleteTransaction: noop,
    onAddRuleFromDescription: (_desc: string, _cat: string, _type: TransactionType) => {},
    onAddTransaction: (_tx: Omit<Transaction, 'id'>) => {},
    onClearCategoryFilter: noop,
  };

  it('syncs sourceFilter when selectedAccount prop changes', () => {
    const { rerender } = render(
      <TransactionTable {...defaultProps} transactions={transactions} selectedAccount="Rewards Card" />
    );

    expect(screen.getByText('Card Flight')).toBeInTheDocument();
    expect(screen.queryByText('Checking Coffee')).not.toBeInTheDocument();

    rerender(<TransactionTable {...defaultProps} transactions={transactions} selectedAccount="all" />);
    expect(screen.getByText('Card Flight')).toBeInTheDocument();
    expect(screen.getByText('Checking Coffee')).toBeInTheDocument();
  });
});

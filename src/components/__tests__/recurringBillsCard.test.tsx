import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { RecurringBillsCard } from '../RecurringBillsCard';
import { Transaction } from '../../types/finance';

const makeTx = (overrides: Partial<Transaction>): Transaction => ({
  id: `tx-${Math.random()}`,
  date: '2026-01-15',
  description: 'StreamFlix',
  amount: 20,
  type: 'expense',
  category: 'Subscriptions & Tech',
  sourceAccount: 'Credit Card',
  sourceFile: 'card.csv',
  ...overrides,
});

describe('RecurringBillsCard', () => {
  it('renders nothing when no recurring bills meet the month threshold', () => {
    const { container } = render(
      <RecurringBillsCard
        transactions={[
          makeTx({ date: '2026-01-10', description: 'One-off Cafe', category: 'Dining & Takeout', amount: 15 }),
          makeTx({ date: '2026-02-10', description: 'One-off Cafe', category: 'Dining & Takeout', amount: 15 }),
        ]}
      />
    );

    expect(container.firstChild).toBeNull();
  });

  it('detects recurring-default categories after 2 distinct months and non-default after 3 months', () => {
    const onSelectCategory = vi.fn();
    const transactions: Transaction[] = [
      // Recurring-default category ("Subscriptions & Tech") across 2 months with merchant number noise
      makeTx({ id: 's1', date: '2026-01-05', description: 'CloudStorage #1001', amount: 10 }),
      makeTx({ id: 's2', date: '2026-02-05', description: 'CloudStorage #1002', amount: 12 }),
      // Non-default category ("Dining & Takeout") across 3 distinct months
      makeTx({
        id: 'd1',
        date: '2026-01-10',
        description: 'Weekly Lunch Club',
        category: 'Dining & Takeout',
        amount: 30,
      }),
      makeTx({
        id: 'd2',
        date: '2026-02-10',
        description: 'Weekly Lunch Club',
        category: 'Dining & Takeout',
        amount: 30,
      }),
      makeTx({
        id: 'd3',
        date: '2026-03-10',
        description: 'Weekly Lunch Club',
        category: 'Dining & Takeout',
        amount: 30,
      }),
      // Income should be ignored
      makeTx({
        id: 'i1',
        date: '2026-01-01',
        description: 'Payroll',
        type: 'income',
        category: 'Salary & Wages',
        amount: 4000,
      }),
      makeTx({
        id: 'i2',
        date: '2026-02-01',
        description: 'Payroll',
        type: 'income',
        category: 'Salary & Wages',
        amount: 4000,
      }),
    ];

    render(<RecurringBillsCard transactions={transactions} onSelectCategory={onSelectCategory} />);

    // 2 recurring items detected: Weekly Lunch Club ($30/mo) + CloudStorage ($11/mo) = $41/mo ($492/yr)
    expect(screen.getByText('2 Detected')).toBeInTheDocument();
    expect(screen.getByText('$41.00')).toBeInTheDocument();
    expect(screen.getByText('$492.00')).toBeInTheDocument();

    // Expand to view individual recurring cards
    fireEvent.click(screen.getByTitle('Expand recurring bills'));

    expect(screen.getByText('CloudStorage')).toBeInTheDocument();
    expect(screen.getByText('Weekly Lunch Club')).toBeInTheDocument();
    expect(screen.getByText('2x billed')).toBeInTheDocument();
    expect(screen.getByText('3x billed')).toBeInTheDocument();

    // Clicking View calls onSelectCategory with the item's category
    const viewButtons = screen.getAllByRole('button', { name: /View/i });
    fireEvent.click(viewButtons[0]);
    expect(onSelectCategory).toHaveBeenCalledWith('Dining & Takeout');
  });
});

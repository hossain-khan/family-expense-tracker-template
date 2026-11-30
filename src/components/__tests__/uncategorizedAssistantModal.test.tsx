import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { UncategorizedAssistantModal } from '../UncategorizedAssistantModal';
import { Transaction } from '../../types/finance';

const uncategorizedTxs: Transaction[] = [
  {
    id: 'uncat-1',
    date: '2026-03-10',
    description: 'MYSTERY MART #42',
    amount: 45.25,
    type: 'expense',
    category: 'Uncategorized Expense',
    sourceAccount: 'Checking',
    sourceFile: 'march.csv',
  },
  {
    id: 'uncat-2',
    date: '2026-03-12',
    description: 'LOCAL BAKERY',
    amount: 14.0,
    type: 'expense',
    category: 'Uncategorized Expense',
    sourceAccount: 'Credit Card',
    sourceFile: 'march.csv',
  },
];

describe('UncategorizedAssistantModal', () => {
  it('renders nothing when closed or when there are no uncategorized transactions', () => {
    const { container: closed } = render(
      <UncategorizedAssistantModal
        isOpen={false}
        onClose={vi.fn()}
        uncategorizedTransactions={uncategorizedTxs}
        onUpdateCategory={vi.fn()}
        onAddRuleFromDescription={vi.fn()}
      />
    );
    expect(closed.firstChild).toBeNull();

    const { container: empty } = render(
      <UncategorizedAssistantModal
        isOpen={true}
        onClose={vi.fn()}
        uncategorizedTransactions={[]}
        onUpdateCategory={vi.fn()}
        onAddRuleFromDescription={vi.fn()}
      />
    );
    expect(empty.firstChild).toBeNull();
  });

  it('walks through items with quick-pick, dropdown, rule toggle, Back, and Save & Finish', () => {
    const onClose = vi.fn();
    const onUpdateCategory = vi.fn();
    const onAddRuleFromDescription = vi.fn();

    render(
      <UncategorizedAssistantModal
        isOpen={true}
        onClose={onClose}
        uncategorizedTransactions={uncategorizedTxs}
        onUpdateCategory={onUpdateCategory}
        onAddRuleFromDescription={onAddRuleFromDescription}
      />
    );

    expect(screen.getByText('1 of 2')).toBeInTheDocument();
    expect(screen.getByText('MYSTERY MART #42')).toBeInTheDocument();

    // Pick a category via quick-pick button and save with rule creation enabled
    fireEvent.click(screen.getByRole('button', { name: 'Dining & Takeout' }));
    fireEvent.click(screen.getByRole('button', { name: /Save & Next/i }));

    expect(onUpdateCategory).toHaveBeenCalledWith('uncat-1', 'Dining & Takeout', 'expense');
    expect(onAddRuleFromDescription).toHaveBeenCalledWith('MYSTERY MART #42', 'Dining & Takeout', 'expense');

    // Now on item 2 of 2
    expect(screen.getByText('2 of 2')).toBeInTheDocument();
    expect(screen.getByText('LOCAL BAKERY')).toBeInTheDocument();

    // Test Back navigation
    fireEvent.click(screen.getByRole('button', { name: /Back/i }));
    expect(screen.getByText('1 of 2')).toBeInTheDocument();

    // Skip item 1 -> back to item 2
    fireEvent.click(screen.getByRole('button', { name: /Skip this item/i }));
    expect(screen.getByText('2 of 2')).toBeInTheDocument();

    // Change category via select dropdown and disable auto-rule checkbox
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'Shopping & Retail' } });
    fireEvent.click(screen.getByRole('checkbox'));

    fireEvent.click(screen.getByRole('button', { name: /Save & Finish/i }));

    expect(onUpdateCategory).toHaveBeenCalledWith('uncat-2', 'Shopping & Retail', 'expense');
    // Rule creation was unchecked for item 2
    expect(onAddRuleFromDescription).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes when skipping the last uncategorized transaction', () => {
    const onClose = vi.fn();
    render(
      <UncategorizedAssistantModal
        isOpen={true}
        onClose={onClose}
        uncategorizedTransactions={[uncategorizedTxs[0]]}
        onUpdateCategory={vi.fn()}
        onAddRuleFromDescription={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /Skip this item/i }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

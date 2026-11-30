import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { TransactionTable } from '../TransactionTable';
import { Transaction } from '../../types/finance';

const transactions: Transaction[] = [
  {
    id: 'tx-1',
    date: '2026-03-01',
    description: 'Monthly Payroll Deposit',
    amount: 4200,
    type: 'income',
    category: 'Primary Salary',
    sourceAccount: 'Family Checking',
    sourceFile: 'checking.csv',
  },
  {
    id: 'tx-2',
    date: '2026-03-05',
    description: 'Fresh Market',
    amount: 120.5,
    type: 'expense',
    category: 'Groceries & Food',
    sourceAccount: 'Visa Credit Card',
    sourceFile: 'visa.csv',
    notes: 'Weekly groceries',
  },
  {
    id: 'tx-3',
    date: '2026-03-10',
    description: 'Card Autopay Transfer',
    amount: 500,
    type: 'transfer',
    category: 'Credit Card Payment',
    sourceAccount: 'Manual Entry',
    sourceFile: 'Manual',
    isExcluded: true,
  },
  {
    id: 'tx-4',
    date: '2026-02-15',
    description: 'City Utility Bill',
    amount: 85,
    type: 'expense',
    category: 'Utilities & Internet',
    sourceAccount: 'Brokerage Cash',
    sourceFile: 'other.csv',
  },
];

describe('TransactionTable interactions, filters, sorting, and forms', () => {
  it('filters by search, type, status, source pill, and category dropdown', () => {
    const onClearCategoryFilter = vi.fn();
    render(
      <TransactionTable
        transactions={transactions}
        onUpdateCategory={vi.fn()}
        onEditTransaction={vi.fn()}
        onDeleteTransaction={vi.fn()}
        onAddRuleFromDescription={vi.fn()}
        onAddTransaction={vi.fn()}
        selectedCategory="Groceries & Food"
        selectedMonth="2026-03"
        onClearCategoryFilter={onClearCategoryFilter}
      />
    );

    // Active category filter pill shows and clears cleanly
    expect(screen.getByText('Active Category Filter:')).toBeInTheDocument();
    expect(screen.getByText('Fresh Market')).toBeInTheDocument();
    expect(screen.queryByText('City Utility Bill')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '× Clear' }));
    expect(onClearCategoryFilter).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Showing 4 of 4 transactions')).toBeInTheDocument();

    // Source pill filter + Reset Source Filter
    fireEvent.click(screen.getByRole('button', { name: 'Visa Credit Card' }));
    expect(screen.getByText('Showing 1 of 4 transactions')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Reset Source Filter' }));
    expect(screen.getByText('Showing 4 of 4 transactions')).toBeInTheDocument();

    // Type filter pills
    fireEvent.click(screen.getByRole('button', { name: 'income' }));
    expect(screen.getByText('Monthly Payroll Deposit')).toBeInTheDocument();
    expect(screen.getByText('Showing 1 of 4 transactions')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'transfer' }));
    expect(screen.getByText('Card Autopay Transfer')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'all' }));

    // Status filter pills (Active vs Excluded)
    fireEvent.click(screen.getByRole('button', { name: 'Excluded' }));
    expect(screen.getByText('Card Autopay Transfer')).toBeInTheDocument();
    expect(screen.getByText('Showing 1 of 4 transactions')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Active' }));
    expect(screen.queryByText('Card Autopay Transfer')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'All Status' }));

    // Search filter + empty state + clear search button
    const searchInput = screen.getByPlaceholderText('Search description, merchant, category...');
    fireEvent.change(searchInput, { target: { value: 'nonexistent-xyz' } });
    expect(screen.getByText('No matching transactions found.')).toBeInTheDocument();

    const clearSearchBtn = searchInput.parentElement!.querySelector('button')!;
    fireEvent.click(clearSearchBtn);
    expect(screen.getByText('Showing 4 of 4 transactions')).toBeInTheDocument();

    // Category dropdown filter
    const categorySelect = screen.getAllByRole('combobox')[0];
    fireEvent.change(categorySelect, { target: { value: 'Utilities & Internet' } });
    expect(screen.getByText('City Utility Bill')).toBeInTheDocument();
    expect(screen.getByText('Showing 1 of 4 transactions')).toBeInTheDocument();
    fireEvent.change(categorySelect, { target: { value: 'all' } });
    expect(screen.getByText('Showing 4 of 4 transactions')).toBeInTheDocument();
  });

  it('sorts by date, description, and amount in ascending and descending order', () => {
    render(
      <TransactionTable
        transactions={transactions}
        onUpdateCategory={vi.fn()}
        onEditTransaction={vi.fn()}
        onDeleteTransaction={vi.fn()}
        onAddRuleFromDescription={vi.fn()}
        onAddTransaction={vi.fn()}
      />
    );

    const getRowDescriptions = () =>
      Array.from(document.querySelectorAll('tbody tr')).map(tr => tr.querySelectorAll('td')[1].textContent || '');

    // Sort by Description
    fireEvent.click(screen.getByText('Description / Title'));
    expect(getRowDescriptions()[0]).toContain('Card Autopay Transfer');
    fireEvent.click(screen.getByText('Description / Title'));
    expect(getRowDescriptions()[0]).toContain('Monthly Payroll Deposit');

    // Sort by Amount
    fireEvent.click(screen.getByText('Amount'));
    expect(getRowDescriptions()[0]).toContain('City Utility Bill');
    fireEvent.click(screen.getByText('Amount'));
    expect(getRowDescriptions()[0]).toContain('Monthly Payroll Deposit');

    // Sort by Date
    fireEvent.click(screen.getByText('Date'));
    expect(getRowDescriptions()[0]).toContain('City Utility Bill');
  });

  it('adds a manual transaction via the Add Transaction form and handles row actions', () => {
    const onAddTransaction = vi.fn();
    const onUpdateCategory = vi.fn();
    const onEditTransaction = vi.fn();
    const onDeleteTransaction = vi.fn();
    const onAddRuleFromDescription = vi.fn();

    render(
      <TransactionTable
        transactions={transactions}
        onUpdateCategory={onUpdateCategory}
        onEditTransaction={onEditTransaction}
        onDeleteTransaction={onDeleteTransaction}
        onAddRuleFromDescription={onAddRuleFromDescription}
        onAddTransaction={onAddTransaction}
      />
    );

    // Open Add Transaction form
    fireEvent.click(screen.getByRole('button', { name: /Add Transaction/i }));
    const descInput = screen.getByPlaceholderText('e.g. Corner Coffee Roasters');
    const amountInput = screen.getByPlaceholderText('0.00');
    const form = descInput.closest('form')!;

    // Invalid (zero) amount should not submit
    fireEvent.change(descInput, { target: { value: 'Corner Coffee' } });
    fireEvent.change(amountInput, { target: { value: '0' } });
    fireEvent.submit(form);
    expect(onAddTransaction).not.toHaveBeenCalled();

    // Valid submission
    fireEvent.change(amountInput, { target: { value: '18.75' } });
    const formSelect = form.querySelector('select')!;
    fireEvent.change(formSelect, { target: { value: 'Dining & Takeout' } });
    fireEvent.click(screen.getByRole('button', { name: /Save/i }));

    expect(onAddTransaction).toHaveBeenCalledWith(
      expect.objectContaining({
        description: 'Corner Coffee',
        amount: 18.75,
        category: 'Dining & Takeout',
        sourceAccount: 'Manual Entry',
        isManualCategory: true,
      })
    );

    // Inline category select update on first row
    const firstRow = document.querySelectorAll('tbody tr')[0];
    const rowCategorySelect = firstRow.querySelector('select')!;
    fireEvent.change(rowCategorySelect, { target: { value: 'Groceries & Food' } });
    expect(onUpdateCategory).toHaveBeenCalledWith('tx-3', 'Groceries & Food');

    // Toggle exclude button on first row (tx-3 is currently excluded)
    fireEvent.click(screen.getByTitle('Include in financial calculations'));
    expect(onEditTransaction).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'tx-3', isExcluded: false, isManualCategory: true })
    );

    // Quick-rule creation & delete buttons
    fireEvent.click(screen.getAllByTitle('Create auto-categorization rule from this merchant')[0]);
    expect(onAddRuleFromDescription).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getAllByTitle('Delete transaction')[0]);
    expect(onDeleteTransaction).toHaveBeenCalledWith('tx-3');

    // Inline note editing: edit existing note, cancel with Escape, then save on blur
    fireEvent.click(screen.getByText('Note: Weekly groceries'));
    const noteInput = screen.getByPlaceholderText('Add note (Enter to save, Esc to cancel)');
    fireEvent.keyDown(noteInput, { key: 'Escape' });
    expect(screen.queryByPlaceholderText('Add note (Enter to save, Esc to cancel)')).not.toBeInTheDocument();

    fireEvent.click(screen.getByText('Note: Weekly groceries'));
    const noteInput2 = screen.getByPlaceholderText('Add note (Enter to save, Esc to cancel)');
    fireEvent.change(noteInput2, { target: { value: 'Updated via blur' } });
    fireEvent.blur(noteInput2);
    expect(onEditTransaction).toHaveBeenCalledWith(expect.objectContaining({ id: 'tx-2', notes: 'Updated via blur' }));
  });

  it('edits all fields in the Edit Transaction modal and cancels cleanly', () => {
    const onEditTransaction = vi.fn();
    render(
      <TransactionTable
        transactions={[transactions[1]]}
        onUpdateCategory={vi.fn()}
        onEditTransaction={onEditTransaction}
        onDeleteTransaction={vi.fn()}
        onAddRuleFromDescription={vi.fn()}
        onAddTransaction={vi.fn()}
      />
    );

    fireEvent.click(screen.getByTitle('Edit transaction details'));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByText('Edit Transaction')).not.toBeInTheDocument();

    fireEvent.click(screen.getByTitle('Edit transaction details'));
    const modalForm = screen.getByRole('button', { name: /Save Changes/i }).closest('form')!;
    const dateInput = modalForm.querySelector('input[type="date"]') as HTMLInputElement;
    const textInputs = modalForm.querySelectorAll('input[type="text"]');
    const amountInput = modalForm.querySelector('input[type="number"]') as HTMLInputElement;
    const selects = modalForm.querySelectorAll('select');
    const excludeCheckbox = modalForm.querySelector('input[type="checkbox"]') as HTMLInputElement;

    fireEvent.change(dateInput, { target: { value: '2026-03-06' } });
    fireEvent.change(textInputs[0], { target: { value: 'Updated Market' } });
    fireEvent.change(amountInput, { target: { value: '99.99' } });
    fireEvent.change(selects[0], { target: { value: 'transfer' } });
    fireEvent.change(selects[1], { target: { value: 'Shopping & Retail' } });
    fireEvent.click(excludeCheckbox);

    fireEvent.click(screen.getByRole('button', { name: /Save Changes/i }));

    expect(onEditTransaction).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'tx-2',
        date: '2026-03-06',
        description: 'Updated Market',
        amount: 99.99,
        type: 'transfer',
        category: 'Shopping & Retail',
        isExcluded: true,
        isManualCategory: true,
      })
    );
  });
});

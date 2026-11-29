import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { TransactionTable } from '../TransactionTable';
import { Transaction } from '../../types/finance';

const sampleTx: Transaction = {
  id: 'tx-note-1',
  date: '2026-03-10',
  description: 'Corner Cafe',
  amount: 12.5,
  type: 'expense',
  category: 'Dining & Takeout',
  sourceAccount: 'Checking',
  sourceFile: 'checking.csv',
};

describe('TransactionTable notes and edit modal portal', () => {
  it('saves an inline note when pressing Enter', () => {
    const onEditTransaction = vi.fn();
    render(
      <TransactionTable
        transactions={[sampleTx]}
        onUpdateCategory={vi.fn()}
        onEditTransaction={onEditTransaction}
        onDeleteTransaction={vi.fn()}
        onAddRuleFromDescription={vi.fn()}
        onAddTransaction={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: '+ Add note' }));
    const input = screen.getByPlaceholderText('Add note (Enter to save, Esc to cancel)');
    fireEvent.change(input, { target: { value: 'Coffee with team' } });
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(onEditTransaction).toHaveBeenCalledWith({
      ...sampleTx,
      notes: 'Coffee with team',
    });
  });

  it('renders Edit Transaction modal in document.body via portal and saves notes', () => {
    const onEditTransaction = vi.fn();
    const { container } = render(
      <TransactionTable
        transactions={[{ ...sampleTx, notes: 'Initial note' }]}
        onUpdateCategory={vi.fn()}
        onEditTransaction={onEditTransaction}
        onDeleteTransaction={vi.fn()}
        onAddRuleFromDescription={vi.fn()}
        onAddTransaction={vi.fn()}
      />
    );

    fireEvent.click(screen.getByTitle('Edit transaction details'));

    const modalHeading = screen.getByText('Edit Transaction');
    expect(container.contains(modalHeading)).toBe(false);
    expect(document.body.contains(modalHeading)).toBe(true);

    const notesInput = screen.getByPlaceholderText('Add a personal memo or context...');
    fireEvent.change(notesInput, { target: { value: 'Updated modal note' } });
    fireEvent.click(screen.getByRole('button', { name: /Save Changes/i }));

    expect(onEditTransaction).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'tx-note-1',
        notes: 'Updated modal note',
      })
    );
  });
});

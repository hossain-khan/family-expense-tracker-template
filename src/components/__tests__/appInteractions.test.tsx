import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { App } from '../../App';
import * as api from '../../utils/api';
import * as registry from '../../processors/registry';

vi.mock('../../utils/api', () => ({
  fetchInitialData: vi.fn(),
  syncTransactionsToD1: vi.fn().mockResolvedValue(true),
  syncEditTransactionToD1: vi.fn().mockResolvedValue(true),
  deleteTransactionFromD1: vi.fn().mockResolvedValue(true),
  syncLoadedFilesToD1: vi.fn().mockResolvedValue(true),
  syncCustomRuleToD1: vi.fn().mockResolvedValue(true),
  deleteCustomRuleFromD1: vi.fn().mockResolvedValue(true),
  clearAllDataInD1: vi.fn().mockResolvedValue(true),
}));

vi.mock('../../processors/registry', async () => {
  const actual = await vi.importActual<typeof registry>('../../processors/registry');
  return {
    ...actual,
    processStatementFile: vi.fn(),
  };
});

describe('App end-to-end interactions (sample data, rules, modals, export, imports)', () => {
  const store = new Map<string, string>();

  beforeEach(() => {
    vi.clearAllMocks();
    store.clear();

    vi.stubGlobal('localStorage', {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, String(value)),
      removeItem: (key: string) => store.delete(key),
      clear: () => store.clear(),
    });

    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      }
    );

    window.Element.prototype.scrollIntoView = vi.fn();
  });

  it('loads sample data via Header button and clears all data via Reset All', async () => {
    vi.mocked(api.fetchInitialData).mockResolvedValue(null);

    render(<App />);

    // Load sample data via Header button
    fireEvent.click(await screen.findByRole('button', { name: /^Sample Data$/i }));

    await waitFor(() => {
      expect(api.syncTransactionsToD1).toHaveBeenCalled();
      expect(api.syncLoadedFilesToD1).toHaveBeenCalled();
    });

    // Clear all data via DropZone Reset All button (avoid getByRole over large sample table DOM)
    fireEvent.click(screen.getByText('Reset All'));
    await waitFor(() => {
      expect(api.clearAllDataInD1).toHaveBeenCalled();
    });
  });

  it('switches tabs, filters by month and account, and exports JSON backup', async () => {
    vi.mocked(api.fetchInitialData).mockResolvedValue({
      transactions: [
        {
          id: 'tx-check-1',
          date: '2026-03-01',
          description: 'Monthly Payroll',
          amount: 4000,
          type: 'income',
          category: 'Primary Salary',
          sourceAccount: 'Family Checking',
          sourceFile: 'checking.csv',
        },
        {
          id: 'tx-card-1',
          date: '2026-02-15',
          description: 'Grocery Run',
          amount: 120,
          type: 'expense',
          category: 'Groceries & Food',
          sourceAccount: 'Family Credit Card',
          sourceFile: 'card.csv',
        },
      ],
      files: [
        { fileName: 'checking.csv', count: 1, accountName: 'Family Checking' },
        { fileName: 'card.csv', count: 1, accountName: 'Family Credit Card' },
      ],
      rules: [],
    });

    const clickSpy = vi.spyOn(window.HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    render(<App />);
    expect(await screen.findByText('Monthly Payroll')).toBeInTheDocument();

    // Switch to Predictive Forecast tab and back to Dashboard
    fireEvent.click(screen.getByRole('button', { name: /Predictive Forecast/i }));
    expect(screen.getByText(/Projected Expense/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Dashboard & Flow/i }));

    // Use Account and Month filters in Header
    fireEvent.change(screen.getByLabelText('Account Filter'), { target: { value: 'Family Checking' } });
    fireEvent.change(screen.getByLabelText('Month Filter'), { target: { value: '2026-03' } });

    // Export JSON backup
    fireEvent.click(screen.getByRole('button', { name: /Export/i }));
    expect(clickSpy).toHaveBeenCalledTimes(1);
    clickSpy.mockRestore();
  });

  it('manages rules, uncategorized assistant, manual additions, edits, and deletions', async () => {
    vi.mocked(api.fetchInitialData).mockResolvedValue({
      transactions: [
        {
          id: 'tx-uncat',
          date: '2026-03-10',
          description: 'MYSTERY CORNER SHOP',
          amount: 28,
          type: 'expense',
          category: 'Uncategorized Expense',
          sourceAccount: 'Checking',
          sourceFile: 'march.csv',
        },
      ],
      files: [{ fileName: 'march.csv', count: 1, accountName: 'Checking' }],
      rules: [
        {
          id: 'custom-init',
          pattern: 'COFFEE',
          category: 'Dining & Takeout',
          type: 'expense',
          matchType: 'contains',
          priority: 10,
          source: 'custom',
        },
      ],
    });

    render(<App />);
    expect(await screen.findByText('MYSTERY CORNER SHOP')).toBeInTheDocument();

    // Open Uncategorized Assistant from banner and categorize item + create rule
    fireEvent.click(screen.getByRole('button', { name: /Review & Categorize Now/i }));
    fireEvent.click(screen.getByRole('button', { name: /Save & Finish/i }));
    await waitFor(() => {
      expect(api.syncEditTransactionToD1).toHaveBeenCalled();
      expect(api.syncCustomRuleToD1).toHaveBeenCalled();
    });

    // Open Auto Rules modal, add a rule, reapply, delete, and close
    fireEvent.click(screen.getByRole('button', { name: /Auto Rules/i }));
    const patternInput = screen.getByPlaceholderText('e.g. GROCERY or UBER');
    fireEvent.change(patternInput, { target: { value: 'SUBWAY' } });
    fireEvent.click(screen.getByRole('button', { name: /Save Rule/i }));
    fireEvent.click(screen.getByRole('button', { name: /Re-apply Rules Now/i }));

    const subwayRow = screen.getByText('SUBWAY').closest('tr')!;
    fireEvent.click(subwayRow.querySelector('button')!);
    await waitFor(() => {
      expect(api.deleteCustomRuleFromD1).toHaveBeenCalled();
    });
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));

    // Add two manual transactions (covers creating and incrementing Manual Entry file count)
    for (const label of ['First Manual Coffee', 'Second Manual Snack']) {
      fireEvent.click(screen.getByRole('button', { name: /Add Transaction/i }));
      fireEvent.change(screen.getByPlaceholderText('e.g. Corner Coffee Roasters'), { target: { value: label } });
      fireEvent.change(screen.getByPlaceholderText('0.00'), { target: { value: '9.50' } });
      fireEvent.click(screen.getByRole('button', { name: /^Save$/i }));
    }
    expect(await screen.findByText('Second Manual Snack')).toBeInTheDocument();

    // Edit transaction via inline note and delete a transaction
    fireEvent.click(screen.getAllByTitle('Delete transaction')[0]);
    await waitFor(() => {
      expect(api.deleteTransactionFromD1).toHaveBeenCalled();
    });
  });

  it('shows Import Successful, Import Complete, and All Duplicates Skipped toasts and dismisses toasts', async () => {
    vi.mocked(api.fetchInitialData).mockResolvedValue(null);

    const txA = {
      id: 'tx-a',
      date: '2026-03-01',
      description: 'Alpha Store',
      amount: 15,
      type: 'expense' as const,
      category: 'Shopping & Retail',
      sourceAccount: 'Checking',
      sourceFile: 'a.csv',
    };
    const txB = {
      id: 'tx-b',
      date: '2026-03-02',
      description: 'Beta Store',
      amount: 20,
      type: 'expense' as const,
      category: 'Shopping & Retail',
      sourceAccount: 'Checking',
      sourceFile: 'b.csv',
    };

    vi.mocked(registry.processStatementFile)
      .mockResolvedValueOnce({
        transactions: [txA],
        accountName: 'Checking',
        fileName: 'a.csv',
        processorId: 'standard-csv',
        errors: [],
      })
      .mockResolvedValueOnce({
        transactions: [txA, txB],
        accountName: 'Checking',
        fileName: 'b.csv',
        processorId: 'standard-csv',
        errors: [],
      })
      .mockResolvedValueOnce({
        transactions: [txA],
        accountName: 'Checking',
        fileName: 'dup.csv',
        processorId: 'standard-csv',
        errors: [],
      });

    const { container } = render(<App />);
    const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;

    // 1. All new -> Import Successful
    fireEvent.change(fileInput, { target: { files: [new File(['csv'], 'a.csv', { type: 'text/csv' })] } });
    expect(await screen.findByText('Import Successful')).toBeInTheDocument();

    // 2. Partial duplicates -> Import Complete
    fireEvent.change(fileInput, { target: { files: [new File(['csv'], 'b.csv', { type: 'text/csv' })] } });
    expect(await screen.findByText('Import Complete')).toBeInTheDocument();

    // 3. All duplicates -> All Duplicates Skipped
    fireEvent.change(fileInput, { target: { files: [new File(['csv'], 'dup.csv', { type: 'text/csv' })] } });
    expect(await screen.findByText('All Duplicates Skipped')).toBeInTheDocument();

    // Dismiss a toast
    const dismissButtons = screen.getAllByRole('button', { name: 'Dismiss notification' });
    fireEvent.click(dismissButtons[0]);
    expect(screen.getAllByRole('button', { name: 'Dismiss notification' })).toHaveLength(dismissButtons.length - 1);
  });
});

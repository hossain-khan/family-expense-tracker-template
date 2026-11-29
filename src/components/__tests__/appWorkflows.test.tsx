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

describe('App workflows (localStorage fallback, dedup, enriched toast)', () => {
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
  });

  it('loads and re-categorizes cached transactions from localStorage when D1 is unavailable', async () => {
    vi.mocked(api.fetchInitialData).mockResolvedValue(null);
    store.set(
      'fet_v1_transactions',
      JSON.stringify([
        {
          id: 'local-1',
          date: '2026-03-05',
          description: 'Fresh Market Supermarket',
          amount: 120,
          type: 'expense',
          category: 'Uncategorized Expense',
          sourceAccount: 'Local Checking',
          sourceFile: 'local.csv',
        },
      ])
    );
    store.set('fet_v1_files', JSON.stringify([{ fileName: 'local.csv', count: 1, accountName: 'Local Checking' }]));

    render(<App />);

    expect(await screen.findByText('Fresh Market Supermarket')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Remove local.csv' })).toBeInTheDocument();
  });

  it('shows Enriched & Imported toast with new and skipped duplicate counts on cross-statement import', async () => {
    vi.mocked(api.fetchInitialData).mockResolvedValue({
      transactions: [
        {
          id: 'tx-dup',
          date: '2026-03-01',
          description: 'Existing Coffee',
          amount: 6,
          type: 'expense',
          category: 'Dining & Takeout',
          sourceAccount: 'Checking',
          sourceFile: 'initial.csv',
        },
      ],
      files: [{ fileName: 'initial.csv', count: 1, accountName: 'Checking' }],
      rules: [],
    });

    vi.mocked(registry.processStatementFile).mockResolvedValueOnce({
      transactions: [
        {
          id: 'tx-dup',
          date: '2026-03-01',
          description: 'Existing Coffee',
          amount: 6,
          type: 'expense',
          category: 'Dining & Takeout',
          sourceAccount: 'Checking',
          sourceFile: 'march.csv',
        },
        {
          id: 'tx-new',
          date: '2026-03-02',
          description: 'New Bookstore',
          amount: 25,
          type: 'expense',
          category: 'Shopping & Retail',
          sourceAccount: 'Checking',
          sourceFile: 'march.csv',
        },
      ],
      accountName: 'Checking',
      fileName: 'march.csv',
      processorId: 'standard-csv',
      errors: [],
      enrichedCount: 1,
    });

    const { container } = render(<App />);
    await screen.findByText('Existing Coffee');

    const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
    const file = new File(['csv'], 'march.csv', { type: 'text/csv' });
    fireEvent.change(fileInput, { target: { files: [file] } });

    expect(await screen.findByText('Enriched & Imported')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Matched & reconciled 1 cross-statement transaction, added 1 new, skipped 1 duplicate from march.csv.'
      )
    ).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByText('New Bookstore')).toBeInTheDocument();
    });
  });

  it('auto-preloads sample data and shows Interactive Demo Mode banner when demoMode is enabled', async () => {
    vi.mocked(api.fetchInitialData).mockResolvedValue(null);

    render(<App demoMode={true} />);

    expect(await screen.findByText('Interactive Demo Mode')).toBeInTheDocument();
    expect((await screen.findAllByText(/Payroll/i)).length).toBeGreaterThan(0);
  });
});

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { DropZone } from '../DropZone';
import { App } from '../../App';
import * as api from '../../utils/api';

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

describe('Per-statement remove button & handleRemoveFile', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    const store = new Map<string, string>();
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

  it('calls onRemoveFile when clicking the X button on an active statement badge', () => {
    const onRemoveFile = vi.fn();
    render(
      <DropZone
        onTransactionsLoaded={vi.fn()}
        onLoadSampleData={vi.fn()}
        loadedFiles={[{ fileName: 'checking-jan.csv', count: 12, accountName: 'Joint Checking' }]}
        onClearAll={vi.fn()}
        onRemoveFile={onRemoveFile}
        customRules={[]}
      />
    );

    const removeBtn = screen.getByRole('button', { name: 'Remove checking-jan.csv' });
    fireEvent.click(removeBtn);

    expect(onRemoveFile).toHaveBeenCalledTimes(1);
    expect(onRemoveFile).toHaveBeenCalledWith('checking-jan.csv');
  });

  it('removes only the selected file transactions and syncs D1 when other files remain', async () => {
    vi.mocked(api.fetchInitialData).mockResolvedValue({
      transactions: [
        {
          id: 'tx-1',
          date: '2026-03-01',
          description: 'Grocery Store',
          amount: 50,
          type: 'expense',
          category: 'Groceries & Food',
          sourceAccount: 'Checking',
          sourceFile: 'checking.csv',
        },
        {
          id: 'tx-2',
          date: '2026-03-02',
          description: 'Coffee Shop',
          amount: 5,
          type: 'expense',
          category: 'Dining & Takeout',
          sourceAccount: 'Credit Card',
          sourceFile: 'card.csv',
        },
      ],
      files: [
        { fileName: 'checking.csv', count: 1, accountName: 'Checking' },
        { fileName: 'card.csv', count: 1, accountName: 'Credit Card' },
      ],
      rules: [],
    });

    render(<App />);

    const removeCheckingBtn = await screen.findByRole('button', { name: 'Remove checking.csv' });
    fireEvent.click(removeCheckingBtn);

    await waitFor(() => {
      expect(screen.queryByRole('button', { name: 'Remove checking.csv' })).not.toBeInTheDocument();
    });
    expect(screen.getByRole('button', { name: 'Remove card.csv' })).toBeInTheDocument();
    expect(api.deleteTransactionFromD1).toHaveBeenCalledWith('tx-1');
    expect(api.syncLoadedFilesToD1).toHaveBeenCalledWith([
      { fileName: 'card.csv', count: 1, accountName: 'Credit Card' },
    ]);
  });

  it('clears all D1 data when removing the last remaining file', async () => {
    vi.mocked(api.fetchInitialData).mockResolvedValue({
      transactions: [
        {
          id: 'tx-1',
          date: '2026-03-01',
          description: 'Grocery Store',
          amount: 50,
          type: 'expense',
          category: 'Groceries & Food',
          sourceAccount: 'Checking',
          sourceFile: 'checking.csv',
        },
      ],
      files: [{ fileName: 'checking.csv', count: 1, accountName: 'Checking' }],
      rules: [],
    });

    render(<App />);

    const removeBtn = await screen.findByRole('button', { name: 'Remove checking.csv' });
    fireEvent.click(removeBtn);

    await waitFor(() => {
      expect(api.clearAllDataInD1).toHaveBeenCalledTimes(1);
    });
  });
});

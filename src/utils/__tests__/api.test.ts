import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  fetchInitialData,
  syncTransactionsToD1,
  syncEditTransactionToD1,
  deleteTransactionFromD1,
  syncLoadedFilesToD1,
  syncCustomRuleToD1,
  deleteCustomRuleFromD1,
  clearAllDataInD1,
} from '../api';
import { CategoryRule, Transaction } from '../../types/finance';

const sampleTx: Transaction = {
  id: 'tx-api-1',
  date: '2026-03-10',
  description: 'Market',
  amount: 45,
  type: 'expense',
  category: 'Groceries & Food',
  sourceAccount: 'Checking',
  sourceFile: 'checking.csv',
};

const sampleRule: CategoryRule = {
  id: 'rule-1',
  pattern: 'MARKET',
  category: 'Groceries & Food',
  type: 'expense',
  matchType: 'contains',
  priority: 10,
};

describe('D1 API client (src/utils/api.ts)', () => {
  const fetchMock = vi.fn();
  let warnSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
    warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    warnSpy.mockRestore();
  });

  it('fetchInitialData returns normalized arrays on 200 OK', async () => {
    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ transactions: [sampleTx], files: [{ fileName: 'a.csv', count: 1, accountName: 'Bank' }] }),
    });

    const res = await fetchInitialData();
    expect(fetchMock).toHaveBeenCalledWith('/api/data');
    expect(res).toEqual({
      transactions: [sampleTx],
      files: [{ fileName: 'a.csv', count: 1, accountName: 'Bank' }],
      rules: [],
    });
  });

  it('fetchInitialData returns null on non-ok status or network error', async () => {
    fetchMock.mockResolvedValueOnce({ ok: false });
    expect(await fetchInitialData()).toBeNull();

    fetchMock.mockRejectedValueOnce(new Error('offline'));
    expect(await fetchInitialData()).toBeNull();
  });

  it('syncs transactions, edits, deletions, files, rules, and clear commands to D1', async () => {
    fetchMock.mockResolvedValue({ ok: true });

    expect(await syncTransactionsToD1([sampleTx])).toBe(true);
    expect(await syncEditTransactionToD1(sampleTx)).toBe(true);
    expect(await deleteTransactionFromD1('tx-api-1')).toBe(true);
    expect(await syncLoadedFilesToD1([{ fileName: 'a.csv', count: 1, accountName: 'Bank' }])).toBe(true);
    expect(await syncCustomRuleToD1(sampleRule)).toBe(true);
    expect(await deleteCustomRuleFromD1('rule-1')).toBe(true);
    expect(await clearAllDataInD1()).toBe(true);

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/transactions',
      expect.objectContaining({ method: 'POST', body: JSON.stringify([sampleTx]) })
    );
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/transactions/edit',
      expect.objectContaining({ method: 'POST', body: JSON.stringify(sampleTx) })
    );
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/transactions/delete',
      expect.objectContaining({ method: 'POST', body: JSON.stringify({ id: 'tx-api-1' }) })
    );
    expect(fetchMock).toHaveBeenCalledWith('/api/clear', expect.objectContaining({ method: 'POST' }));
  });

  it('returns false cleanly when D1 endpoints reject', async () => {
    fetchMock.mockRejectedValue(new Error('network down'));

    expect(await syncTransactionsToD1([sampleTx])).toBe(false);
    expect(await syncEditTransactionToD1(sampleTx)).toBe(false);
    expect(await deleteTransactionFromD1('tx-api-1')).toBe(false);
    expect(await syncLoadedFilesToD1([])).toBe(false);
    expect(await syncCustomRuleToD1(sampleRule)).toBe(false);
    expect(await deleteCustomRuleFromD1('rule-1')).toBe(false);
    expect(await clearAllDataInD1()).toBe(false);
  });
});

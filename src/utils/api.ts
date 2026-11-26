import { Transaction, CategoryRule } from '../types/finance';

export interface LoadedFileMeta {
  fileName: string;
  count: number;
  accountName: string;
}

export interface InitialDataResponse {
  transactions: Transaction[];
  files: LoadedFileMeta[];
  rules: CategoryRule[];
}

// Fetch all persisted data from D1 database
export async function fetchInitialData(): Promise<InitialDataResponse | null> {
  try {
    const res = await fetch('/api/data');
    if (!res.ok) return null;
    const data = await res.json();
    return {
      transactions: Array.isArray(data.transactions) ? data.transactions : [],
      files: Array.isArray(data.files) ? data.files : [],
      rules: Array.isArray(data.rules) ? data.rules : [],
    };
  } catch (e) {
    console.warn('D1 API unavailable, using local browser storage:', e);
    return null;
  }
}

// Sync transaction batch to D1
export async function syncTransactionsToD1(transactions: Transaction[]): Promise<boolean> {
  try {
    const res = await fetch('/api/transactions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(transactions),
    });
    return res.ok;
  } catch (e) {
    console.warn('Failed syncing transactions to D1:', e);
    return false;
  }
}

// Sync edited single transaction to D1
export async function syncEditTransactionToD1(transaction: Transaction): Promise<boolean> {
  try {
    const res = await fetch('/api/transactions/edit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(transaction),
    });
    return res.ok;
  } catch (e) {
    console.warn('Failed syncing edited transaction to D1:', e);
    return false;
  }
}

// Sync single transaction deletion to D1
export async function deleteTransactionFromD1(id: string): Promise<boolean> {
  try {
    const res = await fetch('/api/transactions/delete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    });
    return res.ok;
  } catch (e) {
    console.warn('Failed deleting transaction from D1:', e);
    return false;
  }
}

// Sync loaded files list to D1
export async function syncLoadedFilesToD1(files: LoadedFileMeta[]): Promise<boolean> {
  try {
    const res = await fetch('/api/files', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(files),
    });
    return res.ok;
  } catch (e) {
    console.warn('Failed syncing loaded files to D1:', e);
    return false;
  }
}

// Sync custom rule to D1
export async function syncCustomRuleToD1(rule: CategoryRule): Promise<boolean> {
  try {
    const res = await fetch('/api/rules', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(rule),
    });
    return res.ok;
  } catch (e) {
    console.warn('Failed syncing custom rule to D1:', e);
    return false;
  }
}

// Sync custom rule deletion to D1
export async function deleteCustomRuleFromD1(id: string): Promise<boolean> {
  try {
    const res = await fetch('/api/rules/delete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    });
    return res.ok;
  } catch (e) {
    console.warn('Failed deleting custom rule from D1:', e);
    return false;
  }
}

// Clear all data in D1
export async function clearAllDataInD1(): Promise<boolean> {
  try {
    const res = await fetch('/api/clear', {
      method: 'POST',
    });
    return res.ok;
  } catch (e) {
    console.warn('Failed clearing D1 data:', e);
    return false;
  }
}

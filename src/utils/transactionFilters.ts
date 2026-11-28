import { Transaction } from '../types/finance';

export function getAvailableAccounts(transactions: Transaction[]): string[] {
  const set = new Set<string>();
  (transactions || []).forEach(t => {
    if (t && t.sourceAccount) {
      set.add(t.sourceAccount);
    }
  });
  return Array.from(set).sort((a, b) => a.localeCompare(b));
}

export function filterTransactionsByAccountAndMonth(
  transactions: Transaction[],
  selectedAccount = 'all',
  selectedMonth = 'all'
): Transaction[] {
  return (transactions || []).filter(t => {
    if (!t) return false;
    if (selectedAccount && selectedAccount !== 'all' && t.sourceAccount !== selectedAccount) {
      return false;
    }
    if (selectedMonth && selectedMonth !== 'all' && (!t.date || !t.date.startsWith(selectedMonth))) {
      return false;
    }
    return true;
  });
}

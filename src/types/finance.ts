export type TransactionType = 'income' | 'expense' | 'transfer';

export interface Transaction {
  id: string;
  date: string; // YYYY-MM-DD
  description: string;
  amount: number; // Always positive magnitude
  type: TransactionType;
  category: string;
  sourceAccount: string;
  sourceFile: string;
  isManualCategory?: boolean;
  isExcluded?: boolean;
  notes?: string;
  raw?: Record<string, string>;
}

export interface CategoryRule {
  id: string;
  pattern: string;
  category: string;
  type?: TransactionType;
  matchType: 'contains' | 'exact' | 'startsWith' | 'regex';
  priority: number;
  source?: 'system' | 'custom';
  /** Optional minimum transaction amount (inclusive) for conditional amount rules */
  minAmount?: number;
  /** Optional maximum transaction amount (inclusive) for conditional amount rules */
  maxAmount?: number;
}

export interface CategoryMeta {
  name: string;
  color: string;
  type: TransactionType;
  /** If true, recurring bills detector flags merchants in this category after 2+ distinct months */
  isRecurringDefault?: boolean;
  /** If true, shown as a quick-pick button in the Uncategorized Transaction Assistant */
  isQuickPick?: boolean;
}

export interface SankeyNodeData {
  id: string;
  name: string;
  category: string;
  color: string;
  type: 'source' | 'hub' | 'category' | 'savings';
}

export interface SankeyLinkData {
  source: string;
  target: string;
  value: number;
  color?: string;
}

export interface FilterState {
  search: string;
  category: string;
  type: 'all' | 'income' | 'expense' | 'transfer';
  sourceFile: string;
  startDate: string;
  endDate: string;
}

declare global {
  const __APP_VERSION__: string;
  const __COMMIT_HASH__: string;
  const __DEMO_MODE__: boolean;
}

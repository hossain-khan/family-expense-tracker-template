import { CategoryMeta } from '../types/finance';

/**
 * Default household income, expense, and transfer categories.
 * Add, rename, or recolor categories here to match your family's budget.
 */
export const DEFAULT_CATEGORIES: Record<string, CategoryMeta> = {
  // Income Categories
  'Salary & Wages': { name: 'Salary & Wages', color: '#10b981', type: 'income' },
  'Side & Family Income': { name: 'Side & Family Income', color: '#059669', type: 'income' },
  'Interest & Returns': { name: 'Interest & Returns', color: '#34d399', type: 'income' },
  'Loan Disbursement': { name: 'Loan Disbursement', color: '#2dd4bf', type: 'income' },

  // Dedicated Savings Goals
  'Emergency Savings': { name: 'Emergency Savings', color: '#06b6d4', type: 'expense' },
  'Vacation Savings': { name: 'Vacation Savings', color: '#84cc16', type: 'expense' },

  // Housing, Insurance & Utilities
  'Mortgage & Rent': { name: 'Mortgage & Rent', color: '#6366f1', type: 'expense', isRecurringDefault: true },
  'Home & Property Insurance': {
    name: 'Home & Property Insurance',
    color: '#f43f5e',
    type: 'expense',
    isRecurringDefault: true,
  },
  'Electricity & Water': { name: 'Electricity & Water', color: '#0284c7', type: 'expense', isRecurringDefault: true },
  'Property Tax & Municipal': {
    name: 'Property Tax & Municipal',
    color: '#d97706',
    type: 'expense',
    isRecurringDefault: true,
  },
  'Gas & Heating': { name: 'Gas & Heating', color: '#f97316', type: 'expense', isRecurringDefault: true },
  'Home Maintenance': {
    name: 'Home Maintenance',
    color: '#e11d48',
    type: 'expense',
    isRecurringDefault: true,
    isQuickPick: true,
  },

  // Auto & Transportation
  'Auto & Car Insurance': {
    name: 'Auto & Car Insurance',
    color: '#ef4444',
    type: 'expense',
    isRecurringDefault: true,
  },
  'Auto Repair & Maintenance': { name: 'Auto Repair & Maintenance', color: '#dc2626', type: 'expense' },
  'Gas & Fuel': { name: 'Gas & Fuel', color: '#f97316', type: 'expense', isQuickPick: true },
  'Parking & Tolls': { name: 'Parking & Tolls', color: '#64748b', type: 'expense' },
  'Transit & Rideshare': { name: 'Transit & Rideshare', color: '#06b6d4', type: 'expense' },

  // Family & Childcare
  'Childcare & Daycare': {
    name: 'Childcare & Daycare',
    color: '#a855f7',
    type: 'expense',
    isRecurringDefault: true,
    isQuickPick: true,
  },
  'Education & Activities': { name: 'Education & Activities', color: '#c084fc', type: 'expense' },

  // Telecom, Tech & Subscriptions
  'Phone & Internet': { name: 'Phone & Internet', color: '#0284c7', type: 'expense', isRecurringDefault: true },
  'Subscriptions & Tech': {
    name: 'Subscriptions & Tech',
    color: '#8b5cf6',
    type: 'expense',
    isRecurringDefault: true,
    isQuickPick: true,
  },

  // Everyday Living
  'Groceries & Food': { name: 'Groceries & Food', color: '#14b8a6', type: 'expense', isQuickPick: true },
  'Dining & Takeout': { name: 'Dining & Takeout', color: '#f59e0b', type: 'expense', isQuickPick: true },
  'Healthcare & Medical': { name: 'Healthcare & Medical', color: '#0284c7', type: 'expense' },
  'Shopping & Retail': { name: 'Shopping & Retail', color: '#ec4899', type: 'expense', isQuickPick: true },
  'Travel & Vacation': { name: 'Travel & Vacation', color: '#eab308', type: 'expense', isQuickPick: true },
  'P2P Transfers': { name: 'P2P Transfers', color: '#f43f5e', type: 'expense', isQuickPick: true },
  'Loan & Credit Repayment': { name: 'Loan & Credit Repayment', color: '#fb7185', type: 'expense', isQuickPick: true },
  'Uncategorized Expense': { name: 'Uncategorized Expense', color: '#64748b', type: 'expense' },

  // Internal Transfers (excluded from income/expense totals by default)
  'Credit Card Payment': { name: 'Credit Card Payment', color: '#475569', type: 'transfer' },
  'Internal Transfer': { name: 'Internal Transfer', color: '#334155', type: 'transfer' },
};

export const CATEGORY_COLOR_PALETTE = [
  '#6366f1',
  '#14b8a6',
  '#f59e0b',
  '#8b5cf6',
  '#ef4444',
  '#f97316',
  '#0284c7',
  '#ec4899',
  '#eab308',
  '#10b981',
  '#06b6d4',
  '#84cc16',
  '#a855f7',
  '#d97706',
  '#f43f5e',
  '#e11d48',
  '#dc2626',
  '#9333ea',
  '#c084fc',
];

export const RECURRING_DEFAULT_CATEGORIES = Object.values(DEFAULT_CATEGORIES)
  .filter(c => c.isRecurringDefault)
  .map(c => c.name);

export const QUICK_PICK_CATEGORIES = Object.values(DEFAULT_CATEGORIES)
  .filter(c => c.isQuickPick)
  .map(c => c.name);

import { CategoryRule, Transaction } from '../types/finance';
import { categorizeTransaction } from '../utils/categorizer';
import { ProcessResult, RawExtractedTransaction } from './types';

/**
 * Generates a deterministic transaction ID based on content fingerprint so
 * identical transactions from overlapping or re-imported statements produce matching IDs.
 */
export function generateDeterministicTxId(
  sourceAccount: string,
  date: string,
  description: string,
  amount: number,
  occurrenceIndex: number = 0
): string {
  const normAccount = (sourceAccount || 'unknown').toLowerCase().replace(/[^a-z0-9]/g, '');
  const normDate = (date || '').trim();
  const normDesc = (description || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const normAmount = Math.abs(amount || 0).toFixed(2);

  const rawKey = `${normAccount}_${normDate}_${normDesc}_${normAmount}_${occurrenceIndex}`;

  let hash = 0;
  for (let i = 0; i < rawKey.length; i++) {
    hash = (hash << 5) - hash + rawKey.charCodeAt(i);
    hash |= 0;
  }

  const safeSlug = `${normAccount}_${normDate}_${normAmount}`.replace(/[^a-z0-9_]/gi, '');
  return `tx_${safeSlug}_${Math.abs(hash).toString(36)}`;
}

/**
 * Normalizes common statement date formats (YYYY-MM-DD, MM/DD/YYYY, ISO timestamps) into YYYY-MM-DD.
 */
export function normalizeDate(rawDate: string): string {
  const trimmed = (rawDate || '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;

  // Handle ISO timestamps like "2026-08-12 13:07:10" or "2026-08-12T13:07:10Z"
  const isoPrefix = trimmed.match(/^(\d{4}-\d{2}-\d{2})[ T]/);
  if (isoPrefix) return isoPrefix[1];

  const dateObj = new Date(trimmed);
  if (!isNaN(dateObj.getTime())) {
    return dateObj.toISOString().split('T')[0];
  }
  return trimmed;
}

/**
 * Parses a numeric currency string (e.g., "-$1,234.56", "($45.00)", "+500.00") into
 * a positive magnitude and a sign flag.
 */
export function parseAmountString(rawAmount: string): { amount: number; isNegative: boolean } | null {
  const trimmed = (rawAmount || '').trim();
  if (!trimmed) return null;

  const isAccountingNegative = /^\(.*\)$/.test(trimmed);
  const isNegative = isAccountingNegative || trimmed.includes('-');
  const numeric = parseFloat(trimmed.replace(/[^0-9.]/g, ''));

  if (isNaN(numeric) || numeric === 0) return null;
  return { amount: Math.abs(numeric), isNegative };
}

/**
 * Shared finalization pipeline for any StatementProcessor (CSV, PDF, OCR, etc.).
 * Handles date normalization, multi-occurrence deduplication keys, deterministic IDs,
 * and priority-based rule categorization.
 */
export function finalizeTransactions(
  rawItems: RawExtractedTransaction[],
  options: {
    fileName: string;
    accountName: string;
    processorId: string;
    customRules?: CategoryRule[];
  }
): ProcessResult {
  const { fileName, accountName, processorId, customRules = [] } = options;
  const occurrenceTracker: Record<string, number> = {};
  const transactions: Transaction[] = [];

  for (const item of rawItems) {
    if (!item.date || !item.description || !item.amount || item.amount <= 0) continue;

    const formattedDate = normalizeDate(item.date);
    const cleanDesc = item.description.trim();
    const cleanAmount = Math.round(Math.abs(item.amount) * 100) / 100;
    const sourceAccount = (item.sourceAccount || accountName || 'Imported Account').trim();

    const dupKey = `${sourceAccount}_${formattedDate}_${cleanDesc}_${cleanAmount.toFixed(2)}`;
    const occIdx = occurrenceTracker[dupKey] || 0;
    occurrenceTracker[dupKey] = occIdx + 1;

    const id = generateDeterministicTxId(sourceAccount, formattedDate, cleanDesc, cleanAmount, occIdx);
    let { category, type } = categorizeTransaction(cleanDesc, cleanAmount, item.isIncomeHint, customRules);

    if (category === 'Uncategorized Expense' && item.suggestedCategory) {
      category = item.suggestedCategory;
    }

    transactions.push({
      id,
      date: formattedDate,
      description: cleanDesc,
      amount: cleanAmount,
      type,
      category,
      sourceAccount,
      sourceFile: fileName,
      raw: item.raw,
    });
  }

  return {
    transactions,
    accountName,
    fileName,
    processorId,
    errors: [],
  };
}

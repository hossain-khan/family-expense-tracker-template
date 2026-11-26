import Papa from 'papaparse';
import { CategoryRule } from '../types/finance';
import { finalizeTransactions, parseAmountString } from './helpers';
import { ProcessResult, RawExtractedTransaction, StatementProcessor } from './types';

/**
 * Pure CSV parsing helper used both by `standardCsvProcessor` and by `sampleData.ts`.
 *
 * Supports two common CSV layouts automatically:
 * 1. Signed Amount column: `Date,Description,Amount[,Account][,Category]`
 *    (e.g., `2026-03-01,Monthly Payroll Direct Deposit,4200.00,Family Checking`)
 *    (e.g., `2026-03-02,Fresh Market Supermarket,-142.50,Family Checking`)
 * 2. Separate Debit / Credit columns: `Date,Description,Debit,Credit[,Account][,Category]`
 *
 * Clone this file when adding a custom financial institution CSV processor!
 */
export function parseStandardCsvText(
  csvText: string,
  fileName: string,
  customRules: CategoryRule[] = [],
  defaultAccountName: string = 'Imported CSV'
): ProcessResult {
  const parsed = Papa.parse<string[]>(csvText, {
    skipEmptyLines: true,
  });

  if (!parsed.data || parsed.data.length === 0) {
    return {
      transactions: [],
      accountName: defaultAccountName,
      fileName,
      processorId: 'standard-csv',
      errors: ['File is empty or could not be read.'],
    };
  }

  const rows = parsed.data;
  const firstRow = rows[0].map(cell => cell.trim().toLowerCase());

  const looksLikeHeader =
    firstRow.some(
      h => h.includes('date') || h.includes('description') || h.includes('amount') || h.includes('debit')
    ) ||
    (isNaN(parseFloat(rows[0][0])) && !/^\d{4}-\d{2}-\d{2}$/.test(rows[0][0]?.trim() || ''));

  const startIndex = looksLikeHeader ? 1 : 0;

  // Resolve column indices from header when present, otherwise infer from first data row
  let dateIdx = looksLikeHeader ? firstRow.findIndex(h => h === 'date' || h.includes('date')) : -1;
  let descIdx = looksLikeHeader
    ? firstRow.findIndex(
        h => h === 'description' || h.includes('description') || h.includes('merchant') || h === 'memo'
      )
    : -1;
  let amountIdx = looksLikeHeader ? firstRow.findIndex(h => h === 'amount' || h.includes('amount')) : -1;
  const debitIdx = looksLikeHeader
    ? firstRow.findIndex(h => h === 'debit' || h.includes('debit') || h.includes('withdrawal'))
    : -1;
  const creditIdx = looksLikeHeader
    ? firstRow.findIndex(h => h === 'credit' || h.includes('credit') || h.includes('deposit'))
    : -1;
  const accountIdx = looksLikeHeader ? firstRow.findIndex(h => h === 'account' || h.includes('account')) : -1;
  const categoryIdx = looksLikeHeader ? firstRow.findIndex(h => h === 'category' || h.includes('category')) : -1;

  const sampleRow = rows[startIndex] || [];
  if (dateIdx === -1) {
    dateIdx = sampleRow.findIndex(val => /^\d{4}-\d{2}-\d{2}$|^\d{1,2}\/\d{1,2}\/\d{2,4}$/.test(val?.trim() || ''));
    if (dateIdx === -1) dateIdx = 0;
  }
  if (descIdx === -1) {
    descIdx = sampleRow.findIndex(
      (val, idx) => idx !== dateIdx && isNaN(parseFloat((val || '').replace(/[$",]/g, '')))
    );
    if (descIdx === -1) descIdx = 1;
  }
  if (amountIdx === -1 && debitIdx === -1 && creditIdx === -1) {
    amountIdx = sampleRow.findIndex(
      (val, idx) => idx !== dateIdx && idx !== descIdx && !isNaN(parseFloat((val || '').replace(/[$",]/g, '')))
    );
    if (amountIdx === -1) amountIdx = 2;
  }

  const rawItems: RawExtractedTransaction[] = [];
  const discoveredAccounts = new Set<string>();

  for (let i = startIndex; i < rows.length; i++) {
    const row = rows[i];
    if (!row || row.length < 3) continue;

    const dateStr = row[dateIdx]?.trim() || '';
    const descStr = row[descIdx]?.trim() || '';
    if (!dateStr || !descStr) continue;

    let amount = 0;
    let isIncomeHint = false;

    if (debitIdx !== -1 || creditIdx !== -1) {
      const debitParsed = debitIdx !== -1 ? parseAmountString(row[debitIdx] || '') : null;
      const creditParsed = creditIdx !== -1 ? parseAmountString(row[creditIdx] || '') : null;

      if (debitParsed) {
        amount = debitParsed.amount;
        isIncomeHint = false;
      } else if (creditParsed) {
        amount = creditParsed.amount;
        isIncomeHint = true;
      } else {
        continue;
      }
    } else if (amountIdx !== -1) {
      const parsedAmt = parseAmountString(row[amountIdx] || '');
      if (!parsedAmt) continue;
      amount = parsedAmt.amount;
      isIncomeHint = !parsedAmt.isNegative;
    } else {
      continue;
    }

    const rowAccount = accountIdx !== -1 && row[accountIdx]?.trim() ? row[accountIdx].trim() : defaultAccountName;
    discoveredAccounts.add(rowAccount);

    const suggestedCategory = categoryIdx !== -1 && row[categoryIdx]?.trim() ? row[categoryIdx].trim() : undefined;

    rawItems.push({
      date: dateStr,
      description: descStr,
      amount,
      isIncomeHint,
      sourceAccount: rowAccount,
      suggestedCategory,
      raw: {
        Date: dateStr,
        Description: descStr,
        Amount: amountIdx !== -1 ? row[amountIdx] || '' : `${row[debitIdx] || ''}/${row[creditIdx] || ''}`,
      },
    });
  }

  const resolvedAccountName = discoveredAccounts.size === 1 ? Array.from(discoveredAccounts)[0] : defaultAccountName;

  return finalizeTransactions(rawItems, {
    fileName,
    accountName: resolvedAccountName,
    processorId: 'standard-csv',
    customRules,
  });
}

/**
 * Built-in example processor for standard CSV bank statements.
 * Priority 100 makes it the default fallback for any `.csv` file not claimed
 * by a higher-priority institution-specific processor.
 */
export const standardCsvProcessor: StatementProcessor = {
  id: 'standard-csv',
  name: 'Standard Bank CSV',
  description: 'Standard CSV with Date, Description, Amount (or Debit/Credit), and optional Account/Category columns',
  acceptedExtensions: ['.csv'],
  acceptedMimeTypes: ['text/csv', 'application/vnd.ms-excel'],
  priority: 100,

  canProcess(file: File): boolean {
    return file.name.toLowerCase().endsWith('.csv') || file.type === 'text/csv';
  },

  async process(file: File, context): Promise<ProcessResult> {
    const text = await file.text();
    const fallbackAccount = context.defaultAccountName || file.name.replace(/\.csv$/i, '') || 'Imported CSV';
    return parseStandardCsvText(text, file.name, context.customRules, fallbackAccount);
  },
};

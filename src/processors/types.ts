import { CategoryRule, Transaction } from '../types/finance';

/**
 * Intermediate format returned by a StatementProcessor before ID fingerprinting
 * and rule-based auto-categorization are applied via `finalizeTransactions()`.
 */
export interface RawExtractedTransaction {
  /** Any parseable date string (normalized to YYYY-MM-DD automatically) */
  date: string;
  /** Merchant name or transaction description */
  description: string;
  /** Positive transaction magnitude */
  amount: number;
  /** True if the source statement indicates an inflow / deposit / credit */
  isIncomeHint: boolean;
  /** Optional per-row source account override (e.g., "Joint Checking", "Rewards Visa") */
  sourceAccount?: string;
  /** Optional category hint from the institution (used as fallback if uncategorized) */
  suggestedCategory?: string;
  /** Optional raw source fields preserved for debugging */
  raw?: Record<string, string>;
}

export interface ProcessorContext {
  customRules: CategoryRule[];
  defaultAccountName?: string;
  password?: string;
}

export interface ProcessResult {
  transactions: Transaction[];
  accountName: string;
  fileName: string;
  processorId: string;
  errors: string[];
  needsPassword?: boolean;
  passwordError?: string;
  enrichedCount?: number;
}

/**
 * Pluggable interface for financial institution statement processors.
 * Implement this interface to support any file format: CSV, PDF, image/OCR, XLSX, OFX/QFX, etc.
 */
export interface StatementProcessor {
  /** Unique processor identifier (e.g., 'standard-csv', 'chase-pdf', 'receipt-ocr') */
  id: string;
  /** Human-readable name displayed in the DropZone UI */
  name: string;
  /** Short description of supported format shown to users */
  description: string;
  /** File extensions handled by this processor (e.g., ['.csv'], ['.pdf'], ['.png', '.jpg']) */
  acceptedExtensions: string[];
  /** Optional MIME types accepted by this processor */
  acceptedMimeTypes?: string[];
  /** Matching priority — lower runs first (custom institution processors: 10-50, generic fallback: 100) */
  priority?: number;
  /**
   * Return true if this processor should handle the uploaded file.
   * For text-like files (CSV, TXT, OFX), `textPreview` contains the first ~4KB of UTF-8 text.
   * For binary files (PDF, images, XLSX), `textPreview` is undefined; inspect `file.name` / `file.type` or bytes.
   */
  canProcess: (file: File, textPreview?: string) => boolean | Promise<boolean>;
  /** Parse/extract transactions from the file and return a ProcessResult */
  process: (file: File, context: ProcessorContext) => Promise<ProcessResult>;
}

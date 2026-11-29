import { CategoryRule } from '../types/finance';
import { PdfPasswordError } from './pdfUtils';
import { standardCsvProcessor } from './standardCsvProcessor';
import { ProcessResult, StatementProcessor } from './types';

/**
 * Registry of all active statement processors.
 *
 * To add support for your own bank's CSV, PDF, or Image/OCR statement:
 * 1. Create a new file in `src/processors/` implementing `StatementProcessor`.
 * 2. Import and add it to the `STATEMENT_PROCESSORS` array below with a priority < 100.
 *
 * See `docs/adding-statement-processor.md` for complete CSV, PDF, and OCR recipes.
 */
export const STATEMENT_PROCESSORS: StatementProcessor[] = [
  // Add your custom institution processors here (e.g., chasePdfProcessor, amexCsvProcessor, receiptOcrProcessor)
  standardCsvProcessor,
];

const TEXT_PREVIEW_EXTENSIONS = ['.csv', '.txt', '.tsv', '.ofx', '.qfx', '.json'];

/**
 * Returns a comma-separated list of accepted file extensions for `<input type="file" accept={...} />`.
 */
export function getAcceptedFileExtensions(processors: StatementProcessor[] = STATEMENT_PROCESSORS): string {
  const exts = new Set<string>();
  processors.forEach(p => {
    p.acceptedExtensions.forEach(ext => exts.add(ext.toLowerCase()));
  });
  return Array.from(exts).join(',');
}

/**
 * Returns a human-readable summary of all registered processors for the DropZone UI.
 */
export function getSupportedFormatsSummary(processors: StatementProcessor[] = STATEMENT_PROCESSORS): {
  extensions: string[];
  processorNames: string[];
} {
  const extensions = Array.from(
    new Set(processors.flatMap(p => p.acceptedExtensions.map(e => e.toUpperCase().replace(/^\./, ''))))
  );
  const processorNames = processors.map(p => p.name);
  return { extensions, processorNames };
}

/**
 * Routes an uploaded File to the highest-priority registered StatementProcessor that accepts it.
 */
export async function processStatementFile(
  file: File,
  customRules: CategoryRule[] = [],
  processors: StatementProcessor[] = STATEMENT_PROCESSORS,
  password?: string
): Promise<ProcessResult> {
  const sorted = [...processors].sort((a, b) => (a.priority ?? 50) - (b.priority ?? 50));

  const lowerName = file.name.toLowerCase();
  const isTextLike = TEXT_PREVIEW_EXTENSIONS.some(ext => lowerName.endsWith(ext));

  let textPreview: string | undefined;
  if (isTextLike && typeof file.slice === 'function') {
    try {
      textPreview = await file.slice(0, 4096).text();
    } catch {
      textPreview = undefined;
    }
  }

  for (const processor of sorted) {
    try {
      const matches = await processor.canProcess(file, textPreview);
      if (matches) {
        return await processor.process(file, { customRules, password });
      }
    } catch (err) {
      if (err instanceof PdfPasswordError || (err instanceof Error && err.name === 'PdfPasswordError')) {
        const pdfErr = err as PdfPasswordError;
        return {
          transactions: [],
          accountName: 'Protected PDF',
          fileName: file.name,
          processorId: processor.id,
          errors: [],
          needsPassword: true,
          passwordError: pdfErr.code === 'incorrect-password' ? pdfErr.message : undefined,
        };
      }
      console.error(`Processor "${processor.id}" failed during matching/processing:`, err);
      return {
        transactions: [],
        accountName: 'Unknown Account',
        fileName: file.name,
        processorId: processor.id,
        errors: [`Processor "${processor.name}" failed: ${err instanceof Error ? err.message : 'Unknown error'}`],
      };
    }
  }

  const supported = getAcceptedFileExtensions(sorted);
  return {
    transactions: [],
    accountName: 'Unsupported File',
    fileName: file.name,
    processorId: 'none',
    errors: [
      `No statement processor registered for "${file.name}". Currently accepted formats: ${supported || 'none'}.`,
    ],
  };
}

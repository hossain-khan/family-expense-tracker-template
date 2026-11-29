import type { PDFDocumentProxy } from 'pdfjs-dist';

let pdfjsConfigured = false;

async function getPdfjs() {
  const pdfjsLib = await import('pdfjs-dist');
  if (!pdfjsConfigured && typeof window !== 'undefined' && pdfjsLib.GlobalWorkerOptions) {
    pdfjsLib.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString();
    pdfjsConfigured = true;
  }
  return pdfjsLib;
}

/**
 * Error thrown when a PDF statement requires a password or an incorrect password was supplied.
 */
export class PdfPasswordError extends Error {
  code: 'need-password' | 'incorrect-password';

  constructor(code: 'need-password' | 'incorrect-password', message: string) {
    super(message);
    this.name = 'PdfPasswordError';
    this.code = code;
  }
}

/**
 * Loads a PDF document from a File using `pdfjs-dist`, translating password exceptions into `PdfPasswordError`.
 */
export async function loadPdfDocument(file: File, password?: string): Promise<PDFDocumentProxy> {
  const pdfjsLib = await getPdfjs();
  const data = new Uint8Array(await file.arrayBuffer());

  try {
    return await pdfjsLib.getDocument({ data, ...(password ? { password } : {}) }).promise;
  } catch (err: unknown) {
    const e = err as { name?: string; code?: number };
    if (e?.name === 'PasswordException') {
      if (e.code === 2) {
        throw new PdfPasswordError('incorrect-password', 'Incorrect PDF password. Please try again.');
      }
      throw new PdfPasswordError('need-password', 'This PDF is password-protected.');
    }
    throw err;
  }
}

/**
 * Extracts plain text per page from a PDF File, supporting optional password decryption.
 */
export async function extractPdfTextPages(file: File, password?: string): Promise<string[]> {
  const pdf = await loadPdfDocument(file, password);
  const pages: string[] = [];

  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    const pageText = content.items
      .map(item => ('str' in item ? item.str : ''))
      .join(' ')
      .trim();
    pages.push(pageText);
  }

  return pages;
}

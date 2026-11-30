import { describe, it, expect, vi, beforeEach } from 'vitest';
import { normalizeDate, parseAmountString, finalizeTransactions } from '../helpers';
import { standardCsvProcessor } from '../standardCsvProcessor';
import { extractPdfTextPages, loadPdfDocument } from '../pdfUtils';

const getDocumentMock = vi.fn();

vi.mock('pdfjs-dist', () => ({
  GlobalWorkerOptions: { workerSrc: '' },
  getDocument: (...args: unknown[]) => getDocumentMock(...args),
}));

describe('processor helpers, standardCsvProcessor.process, and extractPdfTextPages', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('normalizes ISO timestamps, slash dates, and passes through unrecognized strings', () => {
    expect(normalizeDate('2026-08-12 13:07:10')).toBe('2026-08-12');
    expect(normalizeDate('2026-08-12T13:07:10Z')).toBe('2026-08-12');
    expect(normalizeDate('03/15/2026')).toBe('2026-03-15');
    expect(normalizeDate('not-a-date')).toBe('not-a-date');
  });

  it('parses accounting negative amounts, blank strings, and zero amounts', () => {
    expect(parseAmountString('($45.25)')).toEqual({ amount: 45.25, isNegative: true });
    expect(parseAmountString('-$1,200.00')).toEqual({ amount: 1200, isNegative: true });
    expect(parseAmountString('+500.00')).toEqual({ amount: 500, isNegative: false });
    expect(parseAmountString('')).toBeNull();
    expect(parseAmountString('0.00')).toBeNull();
  });

  it('applies suggestedCategory fallback and skips invalid rows in finalizeTransactions', () => {
    const result = finalizeTransactions(
      [
        { date: '', description: 'Missing Date', amount: 10 },
        { date: '2026-03-01', description: 'Zero Amount', amount: 0 },
        {
          date: '2026-03-02',
          description: 'Unknown Local Co-op',
          amount: 33.334,
          suggestedCategory: 'Community Giving',
        },
      ],
      {
        fileName: 'custom.csv',
        accountName: 'Family Checking',
        processorId: 'custom',
      }
    );

    expect(result.transactions).toHaveLength(1);
    expect(result.transactions[0].category).toBe('Community Giving');
    expect(result.transactions[0].amount).toBe(33.33);
  });

  it('processes a File via standardCsvProcessor.process() including headerless CSV inference', async () => {
    const csvContent = '2026-03-05,Corner Bakery,-12.50\n2026-03-06,Employer Payroll,3500.00\n';
    const file = new File([csvContent], 'checking-march.csv', { type: 'text/csv' });
    // Ensure file.text() works in jsdom
    if (typeof file.text !== 'function') {
      Object.defineProperty(file, 'text', { value: async () => csvContent });
    }

    expect(standardCsvProcessor.canProcess(file)).toBe(true);
    const result = await standardCsvProcessor.process(file, { customRules: [] });

    expect(result.accountName).toBe('checking-march');
    expect(result.transactions).toHaveLength(2);
    expect(result.transactions[1].type).toBe('income');
  });

  it('extracts plain text pages from a PDF and rethrows non-password errors', async () => {
    const pdfFile = new File([new Uint8Array([37, 80, 68, 70])], 'statement.pdf', { type: 'application/pdf' });
    Object.defineProperty(pdfFile, 'arrayBuffer', {
      value: async () => new Uint8Array([37, 80, 68, 70]).buffer,
    });

    getDocumentMock.mockReturnValueOnce({
      promise: Promise.resolve({
        numPages: 2,
        getPage: vi.fn(async (n: number) => ({
          getTextContent: vi.fn(async () => ({
            items: n === 1 ? [{ str: 'Page 1' }, { str: 'Grocery $40' }] : [{ str: 'Page 2' }, { dir: 'ltr' }],
          })),
        })),
      }),
    });

    const pages = await extractPdfTextPages(pdfFile, 'secret');
    expect(pages).toEqual(['Page 1 Grocery $40', 'Page 2']);

    getDocumentMock.mockReturnValueOnce({
      promise: Promise.reject(new Error('Corrupt PDF stream')),
    });
    await expect(loadPdfDocument(pdfFile)).rejects.toThrow('Corrupt PDF stream');
  });
});

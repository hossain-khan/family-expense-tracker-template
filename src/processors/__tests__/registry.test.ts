import { describe, it, expect } from 'vitest';
import { getAcceptedFileExtensions, getSupportedFormatsSummary, processStatementFile } from '../registry';
import { PdfPasswordError } from '../pdfUtils';
import { StatementProcessor } from '../types';
import { finalizeTransactions } from '../helpers';
import { standardCsvProcessor } from '../standardCsvProcessor';

describe('Statement Processor Registry', () => {
  it('computes accepted extensions and summary dynamically from registered processors', () => {
    const mockPdfProcessor: StatementProcessor = {
      id: 'mock-pdf',
      name: 'Mock Bank PDF',
      description: 'Mock PDF parser',
      acceptedExtensions: ['.pdf'],
      priority: 10,
      canProcess: file => file.name.toLowerCase().endsWith('.pdf'),
      process: async file =>
        finalizeTransactions(
          [{ date: '2026-03-05', description: 'PDF Utility Bill', amount: 95, isIncomeHint: false }],
          { fileName: file.name, accountName: 'Mock Bank', processorId: 'mock-pdf' }
        ),
    };

    const processors = [standardCsvProcessor, mockPdfProcessor];
    expect(getAcceptedFileExtensions(processors)).toBe('.csv,.pdf');
    expect(getSupportedFormatsSummary(processors)).toEqual({
      extensions: ['CSV', 'PDF'],
      processorNames: ['Standard Bank CSV', 'Mock Bank PDF'],
    });
  });

  it('routes files to the highest-priority matching async processor (e.g. PDF / OCR)', async () => {
    const customPdfProcessor: StatementProcessor = {
      id: 'custom-bank-pdf',
      name: 'Custom Bank PDF',
      description: 'Extracts transactions from PDF statements',
      acceptedExtensions: ['.pdf'],
      priority: 10,
      canProcess: file => file.name.toLowerCase().endsWith('.pdf'),
      process: async (file, ctx) =>
        finalizeTransactions(
          [{ date: '2026-03-10', description: 'Fresh Market Supermarket', amount: 72.5, isIncomeHint: false }],
          {
            fileName: file.name,
            accountName: 'Custom PDF Bank',
            processorId: 'custom-bank-pdf',
            customRules: ctx.customRules,
          }
        ),
    };

    const pdfFile = new File(['%PDF-1.4 fake binary'], 'march-statement.pdf', { type: 'application/pdf' });
    const res = await processStatementFile(pdfFile, [], [standardCsvProcessor, customPdfProcessor]);

    expect(res.errors).toHaveLength(0);
    expect(res.processorId).toBe('custom-bank-pdf');
    expect(res.accountName).toBe('Custom PDF Bank');
    expect(res.transactions).toHaveLength(1);
    expect(res.transactions[0]).toMatchObject({
      date: '2026-03-10',
      description: 'Fresh Market Supermarket',
      amount: 72.5,
      category: 'Groceries & Food',
      sourceAccount: 'Custom PDF Bank',
    });
  });

  it('returns a helpful error when no registered processor accepts the file type', async () => {
    const imageFile = new File(['binary'], 'receipt.png', { type: 'image/png' });
    const res = await processStatementFile(imageFile, [], [standardCsvProcessor]);

    expect(res.processorId).toBe('none');
    expect(res.transactions).toHaveLength(0);
    expect(res.errors[0]).toContain('No statement processor registered');
  });

  it('handles PdfPasswordError for password-protected PDFs and retries with password', async () => {
    const protectedPdfProcessor: StatementProcessor = {
      id: 'protected-pdf',
      name: 'Protected PDF',
      description: 'PDF processor requiring password',
      acceptedExtensions: ['.pdf'],
      priority: 10,
      canProcess: file => file.name.toLowerCase().endsWith('.pdf'),
      process: async (file, ctx) => {
        if (!ctx.password) {
          throw new PdfPasswordError('need-password', 'This PDF is password-protected.');
        }
        if (ctx.password !== 'secret123') {
          throw new PdfPasswordError('incorrect-password', 'Incorrect PDF password. Please try again.');
        }
        return finalizeTransactions(
          [{ date: '2026-04-01', description: 'Unlocked Merchant', amount: 42, isIncomeHint: false }],
          {
            fileName: file.name,
            accountName: 'Protected Bank',
            processorId: 'protected-pdf',
            customRules: ctx.customRules,
          }
        );
      },
    };

    const pdfFile = new File(['%PDF-1.4'], 'locked.pdf', { type: 'application/pdf' });

    const needPassRes = await processStatementFile(pdfFile, [], [protectedPdfProcessor]);
    expect(needPassRes.needsPassword).toBe(true);
    expect(needPassRes.passwordError).toBeUndefined();
    expect(needPassRes.errors).toHaveLength(0);

    const wrongPassRes = await processStatementFile(pdfFile, [], [protectedPdfProcessor], 'wrong');
    expect(wrongPassRes.needsPassword).toBe(true);
    expect(wrongPassRes.passwordError).toBe('Incorrect PDF password. Please try again.');

    const unlockedRes = await processStatementFile(pdfFile, [], [protectedPdfProcessor], 'secret123');
    expect(unlockedRes.needsPassword).toBeUndefined();
    expect(unlockedRes.transactions).toHaveLength(1);
    expect(unlockedRes.transactions[0].description).toBe('Unlocked Merchant');
  });
});

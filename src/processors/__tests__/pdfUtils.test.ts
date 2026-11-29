import { describe, it, expect, vi, beforeEach } from 'vitest';
import { PdfPasswordError, loadPdfDocument } from '../pdfUtils';
import * as pdfjsLib from 'pdfjs-dist';

vi.mock('pdfjs-dist', () => ({
  GlobalWorkerOptions: { workerSrc: '' },
  getDocument: vi.fn(),
}));

describe('pdfUtils', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('throws PdfPasswordError with need-password when PasswordException code is 1', async () => {
    vi.mocked(pdfjsLib.getDocument).mockImplementation(
      () =>
        ({
          promise: Promise.reject({ name: 'PasswordException', code: 1 }),
        }) as never
    );

    const file = new File([new Uint8Array([1, 2, 3])], 'statement.pdf', { type: 'application/pdf' });
    Object.defineProperty(file, 'arrayBuffer', {
      value: vi.fn().mockResolvedValue(new Uint8Array([1, 2, 3]).buffer),
    });

    await expect(loadPdfDocument(file)).rejects.toMatchObject({
      name: 'PdfPasswordError',
      code: 'need-password',
      message: 'This PDF is password-protected.',
    });
  });

  it('throws PdfPasswordError with incorrect-password when PasswordException code is 2', async () => {
    vi.mocked(pdfjsLib.getDocument).mockImplementation(
      () =>
        ({
          promise: Promise.reject({ name: 'PasswordException', code: 2 }),
        }) as never
    );

    const file = new File([new Uint8Array([1, 2, 3])], 'statement.pdf', { type: 'application/pdf' });
    Object.defineProperty(file, 'arrayBuffer', {
      value: vi.fn().mockResolvedValue(new Uint8Array([1, 2, 3]).buffer),
    });

    await expect(loadPdfDocument(file, 'bad-pass')).rejects.toBeInstanceOf(PdfPasswordError);
    await expect(loadPdfDocument(file, 'bad-pass')).rejects.toMatchObject({
      code: 'incorrect-password',
      message: 'Incorrect PDF password. Please try again.',
    });
  });
});

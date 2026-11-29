import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { DropZone } from '../DropZone';
import * as registry from '../../processors/registry';
import { Transaction } from '../../types/finance';

vi.mock('../../processors/registry', async () => {
  const actual = await vi.importActual<typeof registry>('../../processors/registry');
  return {
    ...actual,
    processStatementFile: vi.fn(),
  };
});

const unlockedTx: Transaction = {
  id: 'tx-pdf-1',
  date: '2026-04-05',
  description: 'Utility Co',
  amount: 90,
  type: 'expense',
  category: 'Electricity & Water',
  sourceAccount: 'Bank PDF',
  sourceFile: 'locked.pdf',
};

describe('DropZone upload & Unlock Protected PDF modal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('prompts for password, displays inline error on wrong password, and unlocks on valid password', async () => {
    const onTransactionsLoaded = vi.fn();

    vi.mocked(registry.processStatementFile)
      .mockResolvedValueOnce({
        transactions: [],
        accountName: 'Protected PDF',
        fileName: 'locked.pdf',
        processorId: 'mock-pdf',
        errors: [],
        needsPassword: true,
      })
      .mockResolvedValueOnce({
        transactions: [],
        accountName: 'Protected PDF',
        fileName: 'locked.pdf',
        processorId: 'mock-pdf',
        errors: [],
        needsPassword: true,
        passwordError: 'Incorrect PDF password. Please try again.',
      })
      .mockResolvedValueOnce({
        transactions: [unlockedTx],
        accountName: 'Bank PDF',
        fileName: 'locked.pdf',
        processorId: 'mock-pdf',
        errors: [],
        enrichedCount: 2,
      });

    const { container } = render(
      <DropZone
        onTransactionsLoaded={onTransactionsLoaded}
        onLoadSampleData={vi.fn()}
        loadedFiles={[]}
        onClearAll={vi.fn()}
        customRules={[]}
      />
    );

    const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
    const pdfFile = new File(['%PDF-1.4'], 'locked.pdf', { type: 'application/pdf' });
    fireEvent.change(fileInput, { target: { files: [pdfFile] } });

    // Modal appears
    expect(await screen.findByText('Unlock Protected PDF')).toBeInTheDocument();

    const passwordInput = screen.getByLabelText('PDF Password') as HTMLInputElement;
    expect(passwordInput.type).toBe('password');

    // Toggle password visibility
    fireEvent.click(screen.getByRole('button', { name: 'Show password' }));
    expect(passwordInput.type).toBe('text');

    // Submit wrong password
    fireEvent.change(passwordInput, { target: { value: 'wrong-pass' } });
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    expect(await screen.findByText('Incorrect PDF password. Please try again.')).toBeInTheDocument();

    // Submit correct password
    fireEvent.change(passwordInput, { target: { value: 'correct-pass' } });
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    await waitFor(() => {
      expect(onTransactionsLoaded).toHaveBeenCalledWith([unlockedTx], 'locked.pdf', 'Bank PDF', 2);
    });
    expect(screen.queryByText('Unlock Protected PDF')).not.toBeInTheDocument();
  });

  it('allows skipping a password-protected PDF without calling onTransactionsLoaded', async () => {
    const onTransactionsLoaded = vi.fn();

    vi.mocked(registry.processStatementFile).mockResolvedValueOnce({
      transactions: [],
      accountName: 'Protected PDF',
      fileName: 'locked.pdf',
      processorId: 'mock-pdf',
      errors: [],
      needsPassword: true,
    });

    const { container } = render(
      <DropZone
        onTransactionsLoaded={onTransactionsLoaded}
        onLoadSampleData={vi.fn()}
        loadedFiles={[]}
        onClearAll={vi.fn()}
        customRules={[]}
      />
    );

    const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
    const pdfFile = new File(['%PDF-1.4'], 'locked.pdf', { type: 'application/pdf' });
    fireEvent.change(fileInput, { target: { files: [pdfFile] } });

    expect(await screen.findByText('Unlock Protected PDF')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Skip' }));

    await waitFor(() => {
      expect(screen.queryByText('Unlock Protected PDF')).not.toBeInTheDocument();
    });
    expect(onTransactionsLoaded).not.toHaveBeenCalled();
  });

  it('renders processor error messages when a file fails to parse', async () => {
    vi.mocked(registry.processStatementFile).mockResolvedValueOnce({
      transactions: [],
      accountName: 'Unsupported File',
      fileName: 'bad.xyz',
      processorId: 'none',
      errors: ['No statement processor registered for "bad.xyz".'],
    });

    const { container } = render(
      <DropZone
        onTransactionsLoaded={vi.fn()}
        onLoadSampleData={vi.fn()}
        loadedFiles={[]}
        onClearAll={vi.fn()}
        customRules={[]}
      />
    );

    const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
    const badFile = new File(['abc'], 'bad.xyz', { type: 'application/octet-stream' });
    fireEvent.change(fileInput, { target: { files: [badFile] } });

    expect(await screen.findByText('No statement processor registered for "bad.xyz".')).toBeInTheDocument();
  });
});

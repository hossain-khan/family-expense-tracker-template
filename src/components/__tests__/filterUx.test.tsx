import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { ToastContainer, ToastMessage } from '../Toast';
import { SankeyDiagram } from '../SankeyDiagram';
import { Transaction } from '../../types/finance';

vi.mock('lucide-react', () => {
  const MockIcon = (props: Record<string, unknown>) =>
    React.createElement('span', { 'data-testid': props['data-testid'] || 'icon' });
  return {
    CheckCircle2: MockIcon,
    Info: MockIcon,
    AlertTriangle: MockIcon,
    X: MockIcon,
    Sparkles: MockIcon,
    Calendar: MockIcon,
    Maximize2: MockIcon,
    ZoomIn: MockIcon,
    ZoomOut: MockIcon,
    RotateCcw: MockIcon,
    Move: MockIcon,
  };
});

describe('ToastContainer action button', () => {
  it('renders action button, invokes onClick, and dismisses toast on click', () => {
    const onAction = vi.fn();
    const onDismiss = vi.fn();
    const toasts: ToastMessage[] = [
      {
        id: 't-1',
        type: 'info',
        title: 'Category Filter Applied',
        message: 'Showing transactions for "Groceries & Food".',
        action: { label: 'View Transactions ↓', onClick: onAction },
      },
    ];

    render(<ToastContainer toasts={toasts} onDismiss={onDismiss} />);
    const btn = screen.getByRole('button', { name: 'View Transactions ↓' });
    fireEvent.click(btn);

    expect(onAction).toHaveBeenCalledTimes(1);
    expect(onDismiss).toHaveBeenCalledWith('t-1');
  });
});

describe('SankeyDiagram persistent selection & fullscreen context', () => {
  const sampleTx: Transaction[] = [
    {
      id: 'tx-1',
      date: '2026-02-01',
      description: 'Employer Payroll',
      amount: 3000,
      type: 'income',
      category: 'Salary & Payroll',
      sourceAccount: 'Checking',
      sourceFile: 'sample.csv',
    },
    {
      id: 'tx-2',
      date: '2026-02-03',
      description: 'Grocery Store',
      amount: 150,
      type: 'expense',
      category: 'Groceries & Food',
      sourceAccount: 'Checking',
      sourceFile: 'sample.csv',
    },
  ];

  it('keeps selectedCategory flow highlighted and shows View Transactions button in normal mode', () => {
    const onViewTransactions = vi.fn();
    const onCategoryClick = vi.fn();

    const { container } = render(
      <SankeyDiagram
        transactions={sampleTx}
        selectedCategory="Groceries & Food"
        onCategoryClick={onCategoryClick}
        onViewTransactions={onViewTransactions}
      />
    );

    const viewBtn = screen.getByRole('button', { name: 'View Transactions ↓' });
    fireEvent.click(viewBtn);
    expect(onViewTransactions).toHaveBeenCalledTimes(1);

    // At least one link should be highlighted (0.9 opacity) and at least one dimmed (0.1 opacity)
    const links = Array.from(container.querySelectorAll('path.sankey-link'));
    expect(links.some(el => el.getAttribute('stroke-opacity') === '0.9')).toBe(true);
    expect(links.some(el => el.getAttribute('stroke-opacity') === '0.1')).toBe(true);
  });

  it('shows Selected pill in fullscreen header and passes isFullscreen: true on clear', () => {
    const onCategoryClick = vi.fn();

    render(
      <SankeyDiagram transactions={sampleTx} selectedCategory="Groceries & Food" onCategoryClick={onCategoryClick} />
    );

    fireEvent.click(screen.getByTitle('Expand to Fullscreen View for Zoom & Pan'));
    const pill = screen.getByRole('button', { name: /Selected: Groceries & Food/i });
    fireEvent.click(pill);

    expect(onCategoryClick).toHaveBeenCalledWith(null, { isFullscreen: true });
  });
});

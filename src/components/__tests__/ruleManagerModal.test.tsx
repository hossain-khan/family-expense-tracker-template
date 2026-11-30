import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { RuleManagerModal } from '../RuleManagerModal';
import { CategoryRule } from '../../types/finance';

const sampleRules: CategoryRule[] = [
  {
    id: 'custom-1',
    pattern: 'TRADER JOE',
    category: 'Groceries & Food',
    type: 'expense',
    matchType: 'contains',
    priority: 10,
    source: 'custom',
  },
  {
    id: 'sys-income',
    pattern: 'PAYROLL',
    category: 'Primary Salary',
    type: 'income',
    matchType: 'contains',
    priority: 1,
    source: 'system',
  },
  {
    id: 'sys-transfer',
    pattern: 'AUTOPAY',
    category: 'Credit Card Payment',
    type: 'transfer',
    matchType: 'startsWith',
    priority: 2,
    source: 'system',
  },
];

describe('RuleManagerModal', () => {
  it('renders nothing when closed', () => {
    const { container } = render(
      <RuleManagerModal
        isOpen={false}
        onClose={vi.fn()}
        rules={sampleRules}
        onSaveRule={vi.fn()}
        onDeleteRule={vi.fn()}
        onReapplyRules={vi.fn()}
      />
    );
    expect(container.firstChild).toBeNull();
  });

  it('creates a new custom rule, ignores blank patterns, and resets the input', () => {
    const onSaveRule = vi.fn();
    render(
      <RuleManagerModal
        isOpen={true}
        onClose={vi.fn()}
        rules={sampleRules}
        onSaveRule={onSaveRule}
        onDeleteRule={vi.fn()}
        onReapplyRules={vi.fn()}
      />
    );

    const patternInput = screen.getByPlaceholderText('e.g. GROCERY or UBER');
    const selects = screen.getAllByRole('combobox');

    // Whitespace-only pattern should not submit
    fireEvent.change(patternInput, { target: { value: '   ' } });
    fireEvent.submit(patternInput.closest('form')!);
    expect(onSaveRule).not.toHaveBeenCalled();

    // Valid rule with custom category, type, and matchType
    fireEvent.change(patternInput, { target: { value: '  UBER EATS  ' } });
    fireEvent.change(selects[0], { target: { value: 'Dining & Takeout' } });
    fireEvent.change(selects[1], { target: { value: 'expense' } });
    fireEvent.change(selects[2], { target: { value: 'startsWith' } });

    fireEvent.click(screen.getByRole('button', { name: /Save Rule/i }));

    expect(onSaveRule).toHaveBeenCalledWith(
      expect.objectContaining({
        pattern: 'UBER EATS',
        category: 'Dining & Takeout',
        type: 'expense',
        matchType: 'startsWith',
        priority: 10,
        source: 'custom',
      })
    );
    expect(patternInput).toHaveValue('');
  });

  it('switches between custom and built-in rule tabs, deletes custom rules, reapplies, and closes', () => {
    const onDeleteRule = vi.fn();
    const onReapplyRules = vi.fn();
    const onClose = vi.fn();

    render(
      <RuleManagerModal
        isOpen={true}
        onClose={onClose}
        rules={sampleRules}
        onSaveRule={vi.fn()}
        onDeleteRule={onDeleteRule}
        onReapplyRules={onReapplyRules}
      />
    );

    // Custom tab is active by default
    expect(screen.getByText('Custom Rules (1)')).toBeInTheDocument();
    expect(screen.getByText('Built-in Starter Rules (2)')).toBeInTheDocument();
    expect(screen.getByText('TRADER JOE')).toBeInTheDocument();
    expect(screen.queryByText('PAYROLL')).not.toBeInTheDocument();

    // Delete the custom rule (only row action button inside tbody)
    const row = screen.getByText('TRADER JOE').closest('tr')!;
    const deleteBtn = row.querySelector('button')!;
    fireEvent.click(deleteBtn);
    expect(onDeleteRule).toHaveBeenCalledWith('custom-1');

    // Switch to system rules tab
    fireEvent.click(screen.getByText('Built-in Starter Rules (2)'));
    expect(screen.getByText('PAYROLL')).toBeInTheDocument();
    expect(screen.getByText('AUTOPAY')).toBeInTheDocument();
    expect(screen.getAllByText('Built-in')).toHaveLength(2);

    // Switch back to custom rules tab
    fireEvent.click(screen.getByText('Custom Rules (1)'));
    expect(screen.getByText('TRADER JOE')).toBeInTheDocument();

    // Re-apply rules & close
    fireEvent.click(screen.getByRole('button', { name: /Re-apply Rules Now/i }));
    expect(onReapplyRules).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

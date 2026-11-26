import { CategoryRule, TransactionType } from '../types/finance';
import { APP_CONFIG } from '../config/appConfig';
import { DEFAULT_RULES } from '../config/defaultRules';

export { DEFAULT_RULES };

const LOCAL_STORAGE_RULES_KEY = `${APP_CONFIG.storageKeyPrefix}_custom_rules`;

export function getCustomRules(): CategoryRule[] {
  try {
    const saved = localStorage.getItem(LOCAL_STORAGE_RULES_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (e) {
    console.error('Failed to load custom rules', e);
  }
  return [];
}

export function saveCustomRules(rules: CategoryRule[]): void {
  try {
    localStorage.setItem(LOCAL_STORAGE_RULES_KEY, JSON.stringify(rules || []));
  } catch (e) {
    console.error('Failed to save custom rules', e);
  }
}

export function categorizeTransaction(
  description: string = '',
  amount: number = 0,
  isIncomeHint: boolean = false,
  rules: CategoryRule[] = []
): { category: string; type: TransactionType } {
  const safeRules = Array.isArray(rules) ? rules : [];
  const safeDesc = description || '';
  const descUpper = safeDesc.toUpperCase().trim();
  const absAmount = Math.abs(amount || 0);

  const allRules = [...safeRules, ...DEFAULT_RULES].sort((a, b) => (a.priority || 50) - (b.priority || 50));

  for (const rule of allRules) {
    // Check optional declarative amount bounds
    if (rule.minAmount !== undefined && absAmount < rule.minAmount) continue;
    if (rule.maxAmount !== undefined && absAmount > rule.maxAmount) continue;

    let isMatch = false;
    const rulePatternUpper = rule.pattern.toUpperCase();

    if (rule.matchType === 'exact') {
      isMatch = descUpper === rulePatternUpper;
    } else if (rule.matchType === 'startsWith') {
      isMatch = descUpper.startsWith(rulePatternUpper);
    } else if (rule.matchType === 'regex') {
      try {
        const regex = new RegExp(rule.pattern, 'i');
        isMatch = regex.test(safeDesc);
      } catch {
        isMatch = false;
      }
    } else {
      isMatch = descUpper.includes(rulePatternUpper);
    }

    if (isMatch) {
      return {
        category: rule.category,
        type: rule.type || (isIncomeHint ? 'income' : 'expense'),
      };
    }
  }

  if (isIncomeHint) {
    return { category: 'Salary & Wages', type: 'income' };
  }
  return { category: 'Uncategorized Expense', type: 'expense' };
}

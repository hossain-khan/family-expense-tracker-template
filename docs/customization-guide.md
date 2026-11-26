# Customization Guide

All family-specific settings are isolated under `src/config/` so you can tailor the tracker in minutes without modifying UI components.

---

## 1. Currency, Locale & Branding (`src/config/appConfig.ts`)

The template defaults to **USD (`en-US`)**. To switch to another currency/locale (for example `CAD`, `EUR`, `GBP`, or `AUD`), edit `src/config/appConfig.ts`:

```ts
export const APP_CONFIG: AppConfig = {
  appName: 'Smith Family Budget',
  appBadge: 'Home',
  appTagline: 'Household Cash Flow & Predictive Expense Analytics',
  locale: 'en-CA', // e.g., 'en-US', 'en-CA', 'en-GB', 'de-DE', 'en-AU'
  currency: 'CAD', // e.g., 'USD', 'CAD', 'GBP', 'EUR', 'AUD'
  storageKeyPrefix: 'smith_budget_v1',
  exportFilePrefix: 'smith-budget-backup',
  footerCredit: 'Smith Household Finance Tracker',
  repositoryUrl: 'https://github.com/your-username/your-family-budget',
  showDeploymentBadges: true,
  merchantCleanupPatterns: [/#\s*\d+/gi, /\d{4,}/gi],
};
```

Every KPI card, Sankey node, chart axis, tooltip, recurring bill summary, and transaction row uses `src/utils/formatters.ts` and updates automatically.

### Merchant Cleanup Patterns

`merchantCleanupPatterns` strips store numbers or regional suffixes when grouping recurring bills (for example, turning `NETFLIX #98231` and `NETFLIX #98410` into a single `NETFLIX` recurring item). Add regional patterns if your bank appends city/state suffixes.

---

## 2. Budget Categories (`src/config/categories.ts`)

Add, rename, or recolor categories in `DEFAULT_CATEGORIES`:

```ts
'Pet Care': {
  name: 'Pet Care',
  color: '#f472b6',
  type: 'expense',
  isRecurringDefault: false, // true = detected as recurring after 2+ months
  isQuickPick: true,         // true = shown as quick button in Uncategorized Assistant
},
```

Any category not listed in `DEFAULT_CATEGORIES` still works and automatically gets a deterministic color from `CATEGORY_COLOR_PALETTE`.

---

## 3. Auto-Categorization Rules (`src/config/defaultRules.ts`)

Rules are evaluated in ascending `priority` order (lower number = matched first). Custom rules created in the UI default to priority `10`.

### Standard Pattern Rule

```ts
{
  id: 'family-costco',
  pattern: 'COSTCO',
  category: 'Groceries & Food',
  type: 'expense',
  matchType: 'contains', // 'contains' | 'startsWith' | 'exact' | 'regex'
  priority: 15,
  source: 'system',
}
```

### Amount-Conditional Rule (`minAmount` / `maxAmount`)

If a single provider bills two different services under the same merchant name (e.g., bundled Auto + Home insurance, or two different loan payments), use `minAmount` and `maxAmount`:

```ts
{
  id: 'family-ins-auto',
  pattern: 'ACME INSURANCE',
  category: 'Auto & Car Insurance',
  type: 'expense',
  matchType: 'contains',
  priority: 20,
  minAmount: 180,
  source: 'system',
},
{
  id: 'family-ins-home',
  pattern: 'ACME INSURANCE',
  category: 'Home & Property Insurance',
  type: 'expense',
  matchType: 'contains',
  priority: 21,
  maxAmount: 179.99,
  source: 'system',
}
```

/**
 * Central configuration for your family expense tracker.
 * Customize these values after cloning the template.
 */
export interface AppConfig {
  /** Display name in header, footer, and page title */
  appName: string;
  /** Short badge next to the app name (e.g., "Family", "Budget", "Home") */
  appBadge: string;
  /** Subtitle shown in the header */
  appTagline: string;
  /** BCP 47 locale tag used for currency & date formatting (e.g., 'en-US', 'en-CA', 'en-GB', 'de-DE') */
  locale: string;
  /** ISO 4217 currency code (e.g., 'USD', 'CAD', 'EUR', 'GBP', 'AUD') */
  currency: string;
  /** Optional number of decimal digits for currency formatting (e.g., 2 for USD/EUR, 0 for BDT/JPY) */
  currencyFractionDigits?: number;
  /** Namespace prefix for browser localStorage keys */
  storageKeyPrefix: string;
  /** Filename prefix for exported JSON backups */
  exportFilePrefix: string;
  /** Optional credit line shown in the footer */
  footerCredit: string;
  /** Optional GitHub repository URL (e.g., 'https://github.com/your-org/your-repo') to link commit hashes */
  repositoryUrl: string;
  /** Show Cloudflare D1 / Zero Trust infrastructure badges in the footer */
  showDeploymentBadges: boolean;
  /** Regex patterns stripped when normalizing merchant names for recurring bill detection */
  merchantCleanupPatterns: RegExp[];
}

export const APP_CONFIG: AppConfig = {
  appName: 'FamilyFlow',
  appBadge: 'Budget',
  appTagline: 'Household Cash Flow & Predictive Expense Analytics',
  locale: 'en-US',
  currency: 'USD',
  storageKeyPrefix: 'fet_v1',
  exportFilePrefix: 'family-expense-backup',
  footerCredit: 'Built for personal & family budgeting',
  repositoryUrl: '',
  showDeploymentBadges: true,
  merchantCleanupPatterns: [/#\s*\d+/gi, /\d{4,}/gi],
};

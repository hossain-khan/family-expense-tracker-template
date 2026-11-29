import { APP_CONFIG } from '../config/appConfig';

export function formatCurrency(
  value: number,
  options?: { minimumFractionDigits?: number; maximumFractionDigits?: number }
): string {
  const digits = APP_CONFIG.currencyFractionDigits ?? 2;
  return new Intl.NumberFormat(APP_CONFIG.locale, {
    style: 'currency',
    currency: APP_CONFIG.currency,
    currencyDisplay: 'narrowSymbol',
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
    ...options,
  }).format(value);
}

export function getCurrencySymbol(): string {
  try {
    const parts = new Intl.NumberFormat(APP_CONFIG.locale, {
      style: 'currency',
      currency: APP_CONFIG.currency,
    }).formatToParts(0);
    return parts.find(p => p.type === 'currency')?.value || '$';
  } catch {
    return '$';
  }
}

export function formatAxisCurrency(value: number): string {
  const sym = getCurrencySymbol();
  if (Math.abs(value) >= 1000) {
    return `${sym}${+(value / 1000).toFixed(1)}k`;
  }
  return `${sym}${value}`;
}

export function formatMonthLabel(yyyyMm: string, monthFormat: 'long' | 'short' = 'long'): string {
  if (!yyyyMm || yyyyMm === 'all') return 'All Months (Total Period)';
  const dateObj = new Date(`${yyyyMm}-01T00:00:00`);
  if (!isNaN(dateObj.getTime())) {
    return dateObj.toLocaleDateString(APP_CONFIG.locale, { month: monthFormat, year: 'numeric' });
  }
  return yyyyMm;
}

import { parseStandardCsvText } from '../processors/standardCsvProcessor';
import { CategoryRule, Transaction } from '../types/finance';

export const SAMPLE_CHECKING_CSV = `Date,Description,Amount,Account
2026-03-01,Primary Payroll Direct Deposit,4200.00,Family Checking
2026-03-01,Partner Payroll Direct Deposit,3100.00,Family Checking
2026-03-01,Monthly Interest Earned,14.50,Family Checking
2026-03-02,Home Mortgage Payment,-2150.00,Family Checking
2026-03-03,Transfer to Emergency Savings,-500.00,Family Checking
2026-03-03,Transfer to Vacation Savings,-300.00,Family Checking
2026-03-04,Sunshine Childcare Daycare,-1250.00,Family Checking
2026-03-05,City Electric & Water Utility,-165.40,Family Checking
2026-03-06,Regional Gas Utility,-98.20,Family Checking
2026-03-24,Credit Card Payment,-1200.00,Family Checking
2026-02-01,Primary Payroll Direct Deposit,4200.00,Family Checking
2026-02-01,Partner Payroll Direct Deposit,3100.00,Family Checking
2026-02-01,Monthly Interest Earned,13.80,Family Checking
2026-02-02,Home Mortgage Payment,-2150.00,Family Checking
2026-02-03,Transfer to Emergency Savings,-500.00,Family Checking
2026-02-03,Transfer to Vacation Savings,-300.00,Family Checking
2026-02-04,Sunshine Childcare Daycare,-1250.00,Family Checking
2026-02-05,City Electric & Water Utility,-172.10,Family Checking
2026-02-06,Regional Gas Utility,-118.45,Family Checking
2026-02-25,Credit Card Payment,-1100.00,Family Checking
2026-01-01,Primary Payroll Direct Deposit,4200.00,Family Checking
2026-01-01,Partner Payroll Direct Deposit,3100.00,Family Checking
2026-01-01,Monthly Interest Earned,12.90,Family Checking
2026-01-02,Home Mortgage Payment,-2150.00,Family Checking
2026-01-03,Transfer to Emergency Savings,-500.00,Family Checking
2026-01-03,Transfer to Vacation Savings,-300.00,Family Checking
2026-01-04,Sunshine Childcare Daycare,-1250.00,Family Checking
2026-01-05,City Electric & Water Utility,-181.25,Family Checking
2026-01-06,Regional Gas Utility,-126.80,Family Checking
2026-01-07,Municipal Property Tax,-310.00,Family Checking
2026-01-28,Credit Card Payment,-1300.00,Family Checking`;

export const SAMPLE_CREDIT_CARD_CSV = `Date,Description,Debit,Credit,Account
2026-03-07,Fresh Market Supermarket,184.60,,Family Rewards Card
2026-03-08,Corner Coffee Roasters,12.75,,Family Rewards Card
2026-03-09,Fiber Internet Service,75.00,,Family Rewards Card
2026-03-10,Mobile Wireless Plan,85.00,,Family Rewards Card
2026-03-11,Netflix Streaming,17.99,,Family Rewards Card
2026-03-12,Spotify Family Plan,16.99,,Family Rewards Card
2026-03-13,Shell Gas Station,58.40,,Family Rewards Card
2026-03-14,Family Insurance Bundle,225.00,,Family Rewards Card
2026-03-14,Family Insurance Bundle,120.00,,Family Rewards Card
2026-03-15,Neighborhood Pizza Kitchen,42.30,,Family Rewards Card
2026-03-18,Green Valley Grocery,156.80,,Family Rewards Card
2026-03-20,Amazon Marketplace,89.50,,Family Rewards Card
2026-03-22,Community Pharmacy,34.25,,Family Rewards Card
2026-03-24,Payment Thank You,,1200.00,Family Rewards Card
2026-03-26,City Hardware Store,64.10,,Family Rewards Card
2026-03-28,Downtown Bistro Dinner,78.90,,Family Rewards Card
2026-02-08,Fresh Market Supermarket,192.30,,Family Rewards Card
2026-02-09,Fiber Internet Service,75.00,,Family Rewards Card
2026-02-10,Mobile Wireless Plan,85.00,,Family Rewards Card
2026-02-11,Netflix Streaming,17.99,,Family Rewards Card
2026-02-12,Spotify Family Plan,16.99,,Family Rewards Card
2026-02-14,Family Insurance Bundle,225.00,,Family Rewards Card
2026-02-14,Family Insurance Bundle,120.00,,Family Rewards Card
2026-02-16,Shell Gas Station,61.20,,Family Rewards Card
2026-02-19,Green Valley Grocery,148.90,,Family Rewards Card
2026-02-21,Kids Swim Lessons,95.00,,Family Rewards Card
2026-02-23,Auto Service Center,240.00,,Family Rewards Card
2026-02-25,Payment Thank You,,1100.00,Family Rewards Card
2026-01-09,Fiber Internet Service,75.00,,Family Rewards Card
2026-01-10,Mobile Wireless Plan,85.00,,Family Rewards Card
2026-01-11,Netflix Streaming,17.99,,Family Rewards Card
2026-01-12,Spotify Family Plan,16.99,,Family Rewards Card
2026-01-14,Family Insurance Bundle,225.00,,Family Rewards Card
2026-01-14,Family Insurance Bundle,120.00,,Family Rewards Card
2026-01-16,Fresh Market Supermarket,205.40,,Family Rewards Card
2026-01-18,Shell Gas Station,54.80,,Family Rewards Card
2026-01-20,Target Department Store,112.60,,Family Rewards Card
2026-01-22,Neighborhood Pizza Kitchen,38.50,,Family Rewards Card
2026-01-25,Mountain Lodge Hotel,340.00,,Family Rewards Card
2026-01-27,Local Artisan Bakery,24.50,,Family Rewards Card
2026-01-28,Payment Thank You,,1300.00,Family Rewards Card`;

export function getSampleData(customRules: CategoryRule[] = []): {
  transactions: Transaction[];
  files: { fileName: string; count: number; accountName: string }[];
} {
  const checkingRes = parseStandardCsvText(SAMPLE_CHECKING_CSV, 'sample-checking.csv', customRules, 'Family Checking');
  const cardRes = parseStandardCsvText(
    SAMPLE_CREDIT_CARD_CSV,
    'sample-credit-card.csv',
    customRules,
    'Family Rewards Card'
  );

  const combined = [...checkingRes.transactions, ...cardRes.transactions].sort((a, b) => b.date.localeCompare(a.date));

  return {
    transactions: combined,
    files: [
      { fileName: 'sample-checking.csv', count: checkingRes.transactions.length, accountName: checkingRes.accountName },
      { fileName: 'sample-credit-card.csv', count: cardRes.transactions.length, accountName: cardRes.accountName },
    ],
  };
}

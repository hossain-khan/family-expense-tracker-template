# Changelog

All notable changes to **FamilyFlow — Family Expense Tracker Template** will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0] - 2026-11-29

Initial public template release of **FamilyFlow**, a privacy-first, AI-customizable personal and family expense tracker built with React 19, TypeScript, Vite, Tailwind CSS v4, D3 Sankey, Recharts, and optional Cloudflare Workers + D1 SQL sync.

### Added

#### Pluggable Statement Ingestion (`src/processors/`)

- Format-agnostic async `StatementProcessor` pipeline and priority-based file router (`src/processors/registry.ts`).
- Reference `standardCsvProcessor` supporting both signed-amount (`Date,Description,Amount,Account`) and debit/credit (`Date,Description,Debit,Credit,Account`) CSV exports.
- Deterministic content-fingerprint transaction IDs (`src/processors/helpers.ts`) to prevent duplicates across overlapping statement imports.
- Lazy-loaded `pdfjs-dist` PDF extraction utilities (`src/processors/pdfUtils.ts`) with full password-protected PDF support (`PdfPasswordError`, password prompt queue, show/hide toggle, inline error retry, and skip in `DropZone`).
- Per-statement remove (`×`) button in Active Statement Sources and cross-statement `"Enriched & Imported"` deduplication summary toast.

#### Interactive Visualizations & Financial Analytics

- **Sankey Cash-Flow Diagram** (`Income Sources → Total Budget → Expense Categories & Net Savings`) with fullscreen zoom, pan, and category click-to-filter.
- **Expense Breakdown Donut Chart** and **Cumulative Spending Trend Chart** with dynamic currency formatting.
- **Subscriptions & Recurring Bills Detector** with automatic merchant name cleanup, 2-month recurring-default vs. 3-month general detection, and monthly/annual commitment totals.
- **Predictive Expense Forecasting** page with 1-month, quarterly (3M), and annual (12M) projections plus selectable baseline historical months.
- **Global Scope Filters** in the header (Account/Household selector and Month selector) synchronized across KPIs, charts, and the transaction table.

#### Transaction Management & Auto-Categorization

- Priority-based auto-categorization rule engine (`contains`, `startsWith`, `exact`, `regex`) with declarative `minAmount` / `maxAmount` bounds.
- **Uncategorized Transaction Assistant** wizard and **Rule Manager** modal for creating and re-applying custom rules.
- Full transaction management table with search, source/type/status/category filters, transaction exclusion toggle, inline & modal note editing, and viewport-portaled Edit Transaction modal.

#### Customization, Deployment & Security

- Centralized household configuration in `src/config/` (`appConfig.ts`, `categories.ts`, `defaultRules.ts`), including configurable `currency`, `locale`, and `currencyFractionDigits`.
- Local-first browser `localStorage` persistence with JSON backup export and generic 3-month sample dataset.
- Optional **Cloudflare Workers + D1 SQL** backend (`src/worker/index.ts`) with zero-dependency Web Crypto (`RS256`) **Cloudflare Zero Trust Access JWT verification** (`src/worker/accessAuth.ts`).
- Interactive Demo Mode (`EXPENSE_TRACKER_DEMO_MODE=true`) and D1-less static Worker config (`wrangler.demo.json`).
- Comprehensive documentation (`README.md`, `AGENTS.md` with post-clone Initial Setup Checklist, `docs/adding-statement-processor.md`, `docs/customization-guide.md`, `docs/deployment.md`), MIT `LICENSE`, GitHub Actions CI, and unit test suite (18 test files, 67 tests).

[1.0.0]: https://github.com/hossain-khan/family-expense-tracker-template/releases/tag/v1.0.0

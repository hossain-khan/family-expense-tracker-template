# AI Agent Developer Guide (`AGENTS.md`)

This repository is a reusable **Family Expense Tracker Template** built with **React 19**, **TypeScript**, **Vite**, **Tailwind CSS v4**, **D3-Sankey**, **Recharts**, and an optional **Cloudflare Worker + D1 SQL** backend.

When a user clones this template and asks you to customize it for their family, follow the architecture, extension points, and verification steps below.

---

## Quick Verification

Always run the full verification suite before completing any task or committing changes:

```bash
npm run verify   # Prettier format check + ESLint + Vitest + tsc & Vite build
```

---

## Repository Structure

```text
├── sample-data/
│   └── sample-family-statement.csv   # Committed generic CSV for drag-and-drop testing
├── docs/
│   ├── adding-statement-processor.md # Recipes for custom CSV, PDF, and Image/OCR processors
│   ├── customization-guide.md        # Currency, locale, categories, and rules configuration
│   └── deployment.md                 # Cloudflare Workers + D1 + Zero Trust deployment
├── src/
│   ├── config/                       # Primary customization layer
│   │   ├── appConfig.ts              # App name, locale, currency (default USD), storage prefix
│   │   ├── categories.ts             # Household categories, colors, recurring & quick-pick flags
│   │   └── defaultRules.ts           # Built-in auto-categorization rules (supports minAmount/maxAmount)
│   ├── processors/                   # Pluggable statement ingestion layer (CSV, PDF, OCR, etc.)
│   │   ├── types.ts                  # StatementProcessor & RawExtractedTransaction interfaces
│   │   ├── helpers.ts                # Deterministic ID generation, date/amount normalization, finalizeTransactions()
│   │   ├── standardCsvProcessor.ts   # Built-in example CSV processor (priority 100 fallback)
│   │   ├── registry.ts               # Processor registry & file router
│   │   └── __tests__/                # Unit tests for processors and registry
│   ├── components/                   # React UI components (all currency/source-agnostic)
│   ├── types/finance.ts              # Core TypeScript domain types
│   ├── utils/                        # formatters.ts, categorizer.ts, categories.ts, api.ts, sampleData.ts
│   └── worker/index.ts               # Cloudflare Worker API + D1 SQL schema/CRUD
└── wrangler.json                     # Cloudflare deployment config (placeholder DB ID)
```

---

## Common Customization Playbooks

### 1. Add a New Financial Institution Processor (CSV, PDF, Image/OCR, XLSX, OFX)

1. Inspect the user's sample statement (CSV headers, PDF layout, or receipt/statement image).
2. Create a new file in `src/processors/<institution>Processor.ts` implementing `StatementProcessor` from `src/processors/types.ts`:
   - Set `acceptedExtensions` (e.g., `['.csv']`, `['.pdf']`, or `['.png', '.jpg', '.jpeg', '.webp']`).
   - Set `priority` lower than `100` (e.g., `10`–`50`) so it runs before the fallback `standardCsvProcessor`.
   - Implement `canProcess(file, textPreview)` (inspect `textPreview` for CSV/text files; inspect `file.name`/`file.type` or bytes for PDF/images).
   - Implement `async process(file, context)` to extract `RawExtractedTransaction[]` and return `finalizeTransactions(rawItems, { fileName: file.name, accountName, processorId, customRules: context.customRules })`.
3. Register the processor in `STATEMENT_PROCESSORS` inside `src/processors/registry.ts`.
   - `DropZone.tsx` automatically picks up new `acceptedExtensions` and processor names.
   - `TransactionTable.tsx` automatically generates filter pills and colored badges for any new `sourceAccount`.
4. Add a unit test in `src/processors/__tests__/` using anonymized fixture data.
5. See `docs/adding-statement-processor.md` for full CSV, `pdfjs-dist` PDF, and `tesseract.js` / Vision API OCR examples.

### 2. Change Default Currency, Locale, or Branding

- Edit `src/config/appConfig.ts`:
  - Update `currency` (e.g., `'USD'`, `'CAD'`, `'EUR'`, `'GBP'`) and `locale` (e.g., `'en-US'`, `'en-CA'`, `'en-GB'`, `'de-DE'`).
  - Update `appName`, `appBadge`, `appTagline`, `footerCredit`, and `repositoryUrl`.
- All charts, tables, KPIs, and modals read from `src/utils/formatters.ts` automatically.

### 3. Customize Categories & Categorization Rules

- Edit `src/config/categories.ts` to add/rename categories and set `isRecurringDefault` / `isQuickPick` flags.
- Edit `src/config/defaultRules.ts` to add merchant rules. Use optional `minAmount` and `maxAmount` on `CategoryRule` for amount-dependent rules instead of adding custom `if` statements in `categorizer.ts`.

---

## Guardrails & Git Hygiene

1. **Never commit real financial statements or PII** (real names, account numbers, card numbers, or private Cloudflare `database_id`s to public repos). Keep private exports in `my-statements/` (gitignored).
2. **Always run `npm run verify`** after editing code or tests.
3. **Follow conventional commits** (`feat:`, `fix:`, `docs:`, `refactor:`, `test:`, `chore:`).

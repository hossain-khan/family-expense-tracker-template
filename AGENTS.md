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

## Initial Setup Checklist (After Cloning)

When setting up a newly cloned copy of this template for a household, walk through these steps in order:

1. **Install & Verify Baseline**
   - Run `npm install` followed by `npm run verify` to confirm dependencies, tests, and build succeed before making edits.
   - Run `npm run dev` to preview locally at `http://localhost:5173`.
2. **Update Project Identity & Metadata**
   - Update `name` in `package.json`.
   - Update `<title>` in `index.html`.
   - Configure `src/config/appConfig.ts`:
     - Set `appName`, `appBadge`, `appTagline`, `footerCredit`, and `repositoryUrl`.
     - Set `locale`, `currency`, and optional `currencyFractionDigits` (e.g., `2` for USD/CAD/EUR, `0` for BDT/JPY).
     - Set unique `storageKeyPrefix` and `exportFilePrefix` for your household.
     - Set `showDeploymentBadges: false` if running purely locally without Cloudflare Workers/D1.
3. **Customize Household Categories & Starter Rules**
   - Review `src/config/categories.ts` and adjust income, expense, and transfer categories.
   - Review `src/config/defaultRules.ts` and add recurring household merchants/employers.
4. **Prepare Local Statement Workspace & Add Bank Processors**
   - Place real bank statement exports in `my-statements/` (already gitignored — never commit real statements or PII).
   - Add custom bank processors under `src/processors/` and register them in `src/processors/registry.ts` (see Playbook #1 below).
5. **Optional: Configure Cloudflare Workers + D1 Deployment**
   - Update `name`, `database_name`, and `database_id` in `wrangler.json` (never commit private production IDs to a public repo).
   - Follow `docs/deployment.md` for D1 schema setup and Cloudflare Zero Trust access control.
6. **Verify Everything**
   - Run `npm run verify` before committing your initial customization.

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
│   │   ├── appConfig.ts              # App name, locale, currency, fraction digits, storage prefix
│   │   ├── categories.ts             # Household categories, colors, recurring & quick-pick flags
│   │   └── defaultRules.ts           # Built-in auto-categorization rules (supports minAmount/maxAmount)
│   ├── processors/                   # Pluggable statement ingestion layer (CSV, PDF, OCR, etc.)
│   │   ├── types.ts                  # StatementProcessor, ProcessorContext, ProcessResult, RawExtractedTransaction
│   │   ├── helpers.ts                # Deterministic ID generation, date/amount normalization, finalizeTransactions()
│   │   ├── pdfUtils.ts               # pdfjs-dist loader, extractPdfTextPages(), and PdfPasswordError support
│   │   ├── standardCsvProcessor.ts   # Built-in example CSV processor (priority 100 fallback)
│   │   ├── registry.ts               # Processor registry & file router (including PDF password retry flow)
│   │   └── __tests__/                # Unit tests for processors, pdfUtils, and registry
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
   - For PDF statements (including password-protected PDFs), use `loadPdfDocument(file, context.password)` or `extractPdfTextPages(file, context.password)` from `src/processors/pdfUtils.ts` — `registry.ts` and `DropZone.tsx` automatically catch `PdfPasswordError` and prompt the user for the password.
3. Register the processor in `STATEMENT_PROCESSORS` inside `src/processors/registry.ts`.
   - `DropZone.tsx` automatically picks up new `acceptedExtensions` and processor names.
   - `TransactionTable.tsx` automatically generates filter pills and colored badges for any new `sourceAccount`.
4. Add a unit test in `src/processors/__tests__/` using anonymized fixture data.
5. See `docs/adding-statement-processor.md` for full CSV, `pdfjs-dist` PDF, and `tesseract.js` / Vision API OCR examples.

### 2. Change Default Currency, Locale, or Branding

- Edit `src/config/appConfig.ts`:
  - Update `currency` (e.g., `'USD'`, `'CAD'`, `'EUR'`, `'GBP'`, `'BDT'`), `locale` (e.g., `'en-US'`, `'en-CA'`, `'en-GB'`, `'de-DE'`), and optional `currencyFractionDigits` (defaults to `2`; set `0` for zero-decimal currencies).
  - Update `appName`, `appBadge`, `appTagline`, `storageKeyPrefix`, `exportFilePrefix`, `footerCredit`, `repositoryUrl`, and `showDeploymentBadges`.
- All charts, tables, KPIs, and modals read from `src/utils/formatters.ts` automatically.

### 3. Customize Categories & Categorization Rules

- Edit `src/config/categories.ts` to add/rename categories and set `isRecurringDefault` / `isQuickPick` flags.
- Edit `src/config/defaultRules.ts` to add merchant rules. Use optional `minAmount` and `maxAmount` on `CategoryRule` for amount-dependent rules instead of adding custom `if` statements in `categorizer.ts`.

---

## Guardrails & Git Hygiene

1. **Never commit real financial statements or PII** (real names, account numbers, card numbers, or private Cloudflare `database_id`s to public repos). Keep private exports in `my-statements/` (gitignored).
2. **Always run `npm run verify`** after editing code or tests.
3. **Follow conventional commits** (`feat:`, `fix:`, `docs:`, `refactor:`, `test:`, `chore:`).
4. **Release tags use plain semver without a `v` prefix** (e.g., `1.0.0`, `1.1.0`, not `v1.0.0`).

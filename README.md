# FamilyFlow — Family Expense Tracker Template

A modern, privacy-first personal and family expense tracker template built with **React 19**, **TypeScript**, **Vite**, **Tailwind CSS v4**, **D3 Sankey**, and **Recharts**.

Designed to be cloned or used as a GitHub template so any household can plug in their own bank statement processors (**CSV, PDF, image/OCR, XLSX, OFX**, etc.), configure their currency and categories in one place, run 100% locally in the browser, or deploy privately to **Cloudflare Workers + D1 SQL**.

---

## Key Features

1. **Pluggable Statement Processor Architecture (`src/processors/`)**
   - Format-agnostic async processor pipeline: drop **CSV, PDF, or receipt/statement images (OCR)** — whatever your banks export.
   - Ships with one clean, working reference processor (`src/processors/standardCsvProcessor.ts`) supporting signed-amount (`Date,Description,Amount,Account`) and debit/credit (`Date,Description,Debit,Credit,Account`) CSVs.
   - Automatic deterministic transaction IDs prevent duplicates across overlapping statement imports.
2. **Interactive Sankey Cash-Flow Diagram & Analytics**
   - Visualizes **Income Sources → Total Budget → Expense Categories & Net Savings** with fullscreen zoom & pan.
   - Expense breakdown donut chart, cumulative spending trend chart, recurring bills & subscriptions detector, and multi-month predictive expense forecasting.
3. **Rule-Based Auto-Categorization & Review Assistant**
   - Priority-based matching (`contains`, `startsWith`, `exact`, `regex`) plus optional declarative amount bounds (`minAmount` / `maxAmount`).
   - Built-in **Uncategorized Transaction Assistant** wizard to categorize unknown merchants and generate reusable rules in one click.
4. **Centralized Family Configuration (`src/config/`)**
   - Change currency (default `USD`), locale (`en-US`), branding, categories, and starter rules from `src/config/` without touching UI components.
5. **Local-First + Optional Cloudflare D1 Sync**
   - Works out of the box locally with `localStorage`.
   - Includes a ready-to-deploy Cloudflare Worker + D1 SQL backend (`src/worker/index.ts`) for multi-device sync behind Cloudflare Zero Trust.

---

## Quick Start

### 1. Clone & Install

```bash
git clone https://github.com/hossain-khan/family-expense-tracker-template.git my-family-budget
cd my-family-budget
npm install
```

### 2. Run Locally

```bash
npm run dev
```

Open [http://localhost:5173](http://localhost:5173).

### 3. Try It Immediately

- Click **"Load Sample Data"** in the header or dropzone to explore a 3-month generic family dataset (Checking + Credit Card), **or**
- Drag and drop [`sample-data/sample-family-statement.csv`](./sample-data/sample-family-statement.csv) directly onto the upload area.

---

## Make It Yours

| What you want to customize                                      | Where to edit                                    | Guide                                                                |
| :-------------------------------------------------------------- | :----------------------------------------------- | :------------------------------------------------------------------- |
| Currency (`USD` → `CAD`, `EUR`, `GBP`, etc.), locale, app title | `src/config/appConfig.ts`                        | [Customization Guide](./docs/customization-guide.md)                 |
| Budget categories & colors                                      | `src/config/categories.ts`                       | [Customization Guide](./docs/customization-guide.md)                 |
| Default auto-categorization rules                               | `src/config/defaultRules.ts`                     | [Customization Guide](./docs/customization-guide.md)                 |
| Add your bank's CSV, PDF, or Image/OCR statement format         | `src/processors/` + `src/processors/registry.ts` | [Adding a Statement Processor](./docs/adding-statement-processor.md) |
| Deploy with Cloudflare Workers + D1 SQL + Zero Trust            | `wrangler.json`                                  | [Deployment Guide](./docs/deployment.md)                             |
| Customize with an AI coding agent                               | `AGENTS.md`                                      | [AGENTS.md](./AGENTS.md)                                             |

---

## Verification & Scripts

```bash
npm run verify        # Run Prettier + ESLint + Vitest + TypeScript/Vite build
npm run dev           # Start Vite dev server
npm run test          # Run unit tests (Vitest)
npm run lint          # Run ESLint
npm run format        # Auto-format with Prettier
npm run build         # Type-check & build production bundle
npm run deploy        # Build & deploy to Cloudflare Workers
```

---

## Privacy Note

Keep your real bank statement exports in a gitignored directory such as `my-statements/` (already listed in `.gitignore`). Never commit real statements, account numbers, or personal names to a public repository.

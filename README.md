[![CI](https://github.com/hossain-khan/family-expense-tracker-template/actions/workflows/ci.yml/badge.svg)](https://github.com/hossain-khan/family-expense-tracker-template/actions/workflows/ci.yml) [![codecov](https://codecov.io/gh/hossain-khan/family-expense-tracker-template/graph/badge.svg?token=J8XRAM7B6X)](https://codecov.io/gh/hossain-khan/family-expense-tracker-template) [![GitHub Release](https://img.shields.io/github/v/release/hossain-khan/family-expense-tracker-template)
](https://github.com/hossain-khan/family-expense-tracker-template/releases/latest)

# FamilyFlow — Family Expense Tracker Template

A modern, privacy-first personal and family expense tracker template built with **React 19**, **TypeScript**, **Vite**, **Tailwind CSS v4**, **D3 Sankey**, and **Recharts**.

**Live Interactive Demo:** [https://family-expense-demo.gohk.xyz](https://family-expense-demo.gohk.xyz) _(runs 100% in your browser with generic sample data)_

![FamilyFlow Dashboard & Sankey Cash-Flow Preview](./docs/assets/dashboard-preview.png)

> [!IMPORTANT]
> **How This Template Is Meant to Be Used**
>
> Out of the box, this repository is **intentionally barebones** on bank integrations (it only ships one generic CSV processor). Every country, bank, and credit card exports statements in its own CSV, PDF, or receipt format, and every household budgets differently.
>
> **The intended workflow is: Fork / Use this template → Drop your real bank statement exports into the gitignored `my-statements/` folder → Ask your AI coding agent (Claude Code, Cursor, GitHub Copilot, Gemini, Codex, etc.) to read [`AGENTS.md`](./AGENTS.md) and build custom processors, categories, and rules tailored to your family.**

---

## Customize It in 5 Minutes with an AI Coding Agent

1. **Create your private copy**: Click **"Use this template"** (or fork/clone) into a **private** repository.
2. **Add sample bank exports locally**: Export 1–2 recent statements (CSV, PDF, password-protected PDF, or receipt images) from your banks and place them in `my-statements/` (already listed in `.gitignore` so your financial data is never committed).
3. **Prompt your AI coding agent**: Open the repo in your preferred AI agent and paste one of the starter prompts below. [`AGENTS.md`](./AGENTS.md) gives the agent the exact architecture, extension points, privacy guardrails, and verification suite (`npm run verify`).

### Example Starter Prompts

- **Initial Household Setup**
  > _"Read `AGENTS.md` and run through the Initial Setup Checklist. Configure this tracker for my household ('Smith Family Budget'), set currency to `CAD` (`en-CA`, 2 decimal digits), and disable Cloudflare deployment badges since I'll run it locally."_
- **Build a Custom Bank Processor (CSV, PDF, or Image/OCR)**
  > _"Read `AGENTS.md`. Inspect `my-statements/chase-checking.csv` and `my-statements/amex-march.pdf`. Build and register custom statement processors in `src/processors/` (using `src/processors/pdfUtils.ts` for PDFs), add anonymized unit tests, and run `npm run verify`."_
- **Tailor Categories & Auto-Categorization Rules**
  > _"Read `AGENTS.md`. Based on the merchants in `my-statements/`, update `src/config/categories.ts` and `src/config/defaultRules.ts` for my family's recurring bills, groceries, and income sources, then run `npm run verify`."_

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

> [!TIP]
> Click **"Load Sample Data"** in the header or dropzone to explore a 3-month generic family dataset (Checking + Credit Card), or drag and drop [`sample-data/sample-family-statement.csv`](./sample-data/sample-family-statement.csv) directly onto the upload area.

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

> [!CAUTION]
> Keep your real bank statement exports in a gitignored directory such as `my-statements/` (already listed in `.gitignore`). Never commit real statements, account numbers, card numbers, or personal names to a public repository.

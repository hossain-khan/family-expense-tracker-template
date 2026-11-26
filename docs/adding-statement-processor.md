# Adding a Custom Financial Institution Processor

This app uses a pluggable, async **Statement Processor Registry** (`src/processors/`) so you can import statements in **any format** your bank or credit card provides:

- Custom **CSV** exports (different headers, headerless CSVs, multi-currency, debit/credit columns)
- **PDF** bank or credit card statements (using `pdfjs-dist` client-side)
- **Images / Photos / Receipts** via **OCR** (using `tesseract.js` client-side, or a Vision LLM via your Cloudflare Worker)
- **Excel (`.xlsx`)** or **OFX / QFX** exports

Once you register a processor in `src/processors/registry.ts`, the **DropZone** automatically accepts its file extensions, displays it in the supported formats list, and the **Transaction Table** automatically creates filter pills and colored badges for its `sourceAccount` name.

---

## How the Processor Pipeline Works

Every processor implements `StatementProcessor` (`src/processors/types.ts`) and delegates ID generation, date normalization, deduplication, and rule-based categorization to `finalizeTransactions()` (`src/processors/helpers.ts`):

1. User drops or selects one or more files in `DropZone.tsx`.
2. `processStatementFile()` (`src/processors/registry.ts`) sorts registered processors by `priority` (lower runs first).
3. For text-based files (`.csv`, `.txt`, `.ofx`, etc.), it passes a 4 KB `textPreview` to `canProcess(file, textPreview)`. For binary files (`.pdf`, `.png`, `.jpg`), `textPreview` is `undefined`.
4. The first matching processor runs `await processor.process(file, context)` and returns a `ProcessResult`.

---

## Recipe 1: Custom Bank CSV Processor

Use this pattern when your bank's CSV has unique headers, is headerless, or needs custom filtering (e.g., skipping pending transactions or picking a specific currency column).

Create `src/processors/myBankCsvProcessor.ts`:

```ts
import Papa from 'papaparse';
import { finalizeTransactions, parseAmountString } from './helpers';
import { ProcessResult, RawExtractedTransaction, StatementProcessor } from './types';

export const myBankCsvProcessor: StatementProcessor = {
  id: 'my-bank-csv',
  name: 'My Bank Checking CSV',
  description: 'Parses My Bank checking exports (Posting Date, Details, Amount, Balance)',
  acceptedExtensions: ['.csv'],
  acceptedMimeTypes: ['text/csv'],
  priority: 20, // Runs before standardCsvProcessor (priority 100)

  canProcess(file, textPreview) {
    if (!file.name.toLowerCase().endsWith('.csv')) return false;
    const header = (textPreview || '').split(/\r?\n/)[0]?.toLowerCase() || '';
    return header.includes('posting date') && header.includes('details');
  },

  async process(file, context): Promise<ProcessResult> {
    const text = await file.text();
    const parsed = Papa.parse<string[]>(text, { skipEmptyLines: true });
    const rows = parsed.data || [];
    const rawItems: RawExtractedTransaction[] = [];

    for (let i = 1; i < rows.length; i++) {
      const [dateStr, descStr, amtStr] = rows[i];
      const parsedAmt = parseAmountString(amtStr || '');
      if (!dateStr || !descStr || !parsedAmt) continue;

      rawItems.push({
        date: dateStr,
        description: descStr,
        amount: parsedAmt.amount,
        isIncomeHint: !parsedAmt.isNegative,
        sourceAccount: 'My Bank Checking',
      });
    }

    return finalizeTransactions(rawItems, {
      fileName: file.name,
      accountName: 'My Bank Checking',
      processorId: this.id,
      customRules: context.customRules,
    });
  },
};
```

---

## Recipe 2: PDF Bank Statement Processor (Client-Side)

If your bank only provides monthly **PDF** statements, you can parse them 100% locally in the browser using `pdfjs-dist`:

```bash
npm install pdfjs-dist
```

Create `src/processors/myBankPdfProcessor.ts`:

```ts
import * as pdfjsLib from 'pdfjs-dist';
import { finalizeTransactions, parseAmountString } from './helpers';
import { ProcessResult, RawExtractedTransaction, StatementProcessor } from './types';

// Configure PDF.js worker for Vite
pdfjsLib.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString();

export const myBankPdfProcessor: StatementProcessor = {
  id: 'my-bank-pdf',
  name: 'My Bank PDF Statement',
  description: 'Extracts transactions from monthly PDF statements locally in the browser',
  acceptedExtensions: ['.pdf'],
  acceptedMimeTypes: ['application/pdf'],
  priority: 30,

  canProcess(file) {
    return file.name.toLowerCase().endsWith('.pdf') || file.type === 'application/pdf';
  },

  async process(file, context): Promise<ProcessResult> {
    const buffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: buffer }).promise;

    const lines: string[] = [];
    for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
      const page = await pdf.getPage(pageNum);
      const textContent = await page.getTextContent();
      const pageText = textContent.items.map(item => ('str' in item ? item.str : '')).join(' ');
      lines.push(...pageText.split(/\r?\n/));
    }

    // Example regex matching lines like: "2026-03-14  SUPERMARKET #42  -84.50"
    const txRegex = /(\d{4}-\d{2}-\d{2})\s+(.+?)\s+([+-]?\$?[\d,]+\.\d{2})/g;
    const rawItems: RawExtractedTransaction[] = [];

    for (const line of lines) {
      for (const match of line.matchAll(txRegex)) {
        const [, dateStr, descStr, amtStr] = match;
        const parsedAmt = parseAmountString(amtStr);
        if (!parsedAmt) continue;

        rawItems.push({
          date: dateStr,
          description: descStr.trim(),
          amount: parsedAmt.amount,
          isIncomeHint: !parsedAmt.isNegative,
          sourceAccount: 'My Bank (PDF)',
        });
      }
    }

    return finalizeTransactions(rawItems, {
      fileName: file.name,
      accountName: 'My Bank (PDF)',
      processorId: this.id,
      customRules: context.customRules,
    });
  },
};
```

---

## Recipe 3: Image / Receipt OCR Processor

You have two options for parsing statement screenshots or paper receipts:

### Option A: 100% Local Client-Side OCR (`tesseract.js`)

```bash
npm install tesseract.js
```

```ts
import { createWorker } from 'tesseract.js';
import { finalizeTransactions, parseAmountString } from './helpers';
import { ProcessResult, RawExtractedTransaction, StatementProcessor } from './types';

export const receiptOcrProcessor: StatementProcessor = {
  id: 'receipt-ocr',
  name: 'Receipt / Statement Image (OCR)',
  description: 'Extracts text from PNG/JPG receipts or statement screenshots locally via Tesseract.js',
  acceptedExtensions: ['.png', '.jpg', '.jpeg', '.webp'],
  acceptedMimeTypes: ['image/png', 'image/jpeg', 'image/webp'],
  priority: 40,

  canProcess(file) {
    return file.type.startsWith('image/') || /\.(png|jpe?g|webp)$/i.test(file.name);
  },

  async process(file, context): Promise<ProcessResult> {
    const worker = await createWorker('eng');
    const { data } = await worker.recognize(file);
    await worker.terminate();

    // Parse date, merchant, and total from OCR text (adapt to your receipt/screenshot layout)
    const rawItems: RawExtractedTransaction[] = [];
    const totalMatch = data.text.match(/TOTAL\s*[:$]?\s*([\d,]+\.\d{2})/i);
    const dateMatch = data.text.match(/(\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2}\/\d{2,4})/);
    const firstLine = data.text.split(/\r?\n/).find(l => l.trim().length > 2) || 'Scanned Receipt';

    if (totalMatch) {
      const parsedAmt = parseAmountString(totalMatch[1]);
      if (parsedAmt) {
        rawItems.push({
          date: dateMatch ? dateMatch[1] : new Date().toISOString().slice(0, 10),
          description: firstLine.trim(),
          amount: parsedAmt.amount,
          isIncomeHint: false,
          sourceAccount: 'Scanned Receipt',
        });
      }
    }

    return finalizeTransactions(rawItems, {
      fileName: file.name,
      accountName: 'Scanned Receipt',
      processorId: this.id,
      customRules: context.customRules,
    });
  },
};
```

### Option B: Vision LLM via Cloudflare Worker Endpoint

For higher accuracy on complex bank screenshots or multi-line PDFs/photos:

1. Add a `POST /api/extract-statement` route in `src/worker/index.ts` that sends the uploaded file to a Vision model (e.g., Gemini, OpenAI, or Cloudflare Workers AI) with a structured JSON schema returning `RawExtractedTransaction[]`.
2. Call `fetch('/api/extract-statement', { method: 'POST', body: formData })` inside your processor's `process()` method and pass the returned items to `finalizeTransactions()`.

---

## Registering Your Processor

Open [`src/processors/registry.ts`](../src/processors/registry.ts) and add your processor before `standardCsvProcessor`:

```ts
import { myBankCsvProcessor } from './myBankCsvProcessor';
import { myBankPdfProcessor } from './myBankPdfProcessor';
import { standardCsvProcessor } from './standardCsvProcessor';

export const STATEMENT_PROCESSORS: StatementProcessor[] = [
  myBankCsvProcessor,
  myBankPdfProcessor,
  standardCsvProcessor, // Priority 100 fallback
];
```

---

## Testing Your Processor

Add a unit test in `src/processors/__tests__/` with anonymized sample rows and run:

```bash
npm run verify
```

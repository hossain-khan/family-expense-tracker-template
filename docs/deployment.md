# Deployment Guide (Local vs. Cloudflare Workers + D1)

## Option 1: Local-Only Mode (Zero Config)

When running `npm run dev` (or hosting the static `dist/` folder), the app automatically falls back to browser `localStorage` if `/api/data` is unavailable. No database or cloud account is required.

Use the **Export** button in the header at any time to download a JSON backup of your transactions.

---

## Option 2: Private Multi-Device Sync on Cloudflare Workers + D1

To share the tracker across family devices with persistent SQL storage:

### 1. Authenticate with Wrangler

```bash
npx wrangler login
```

### 2. Create a Cloudflare D1 Database

```bash
npx wrangler d1 create family-expense-tracker-db
```

Copy the `database_id` printed in the terminal.

### 3. Update `wrangler.json`

Replace `YOUR_D1_DATABASE_ID` (and optionally `name` / `database_name`) in `wrangler.json`:

```json
{
  "name": "my-family-expense-tracker",
  "d1_databases": [
    {
      "binding": "DB",
      "database_name": "family-expense-tracker-db",
      "database_id": "<paste-your-d1-database-id-here>"
    }
  ]
}
```

> **Note:** The Worker (`src/worker/index.ts`) automatically initializes the `transactions`, `loaded_files`, and `custom_rules` tables on the first API request.

### 4. Deploy

```bash
npm run deploy
```

### 5. Protect with Cloudflare Zero Trust (Recommended)

Because this app stores personal household financial data, protect your deployed `*.workers.dev` or custom domain using **Cloudflare Zero Trust Access**:

1. Open the Cloudflare Zero Trust dashboard → **Access → Applications → Add an application → Self-hosted**.
2. Enter your deployed Worker hostname.
3. Add an **Allow** policy restricted to your family members' email addresses (e.g., via Google SSO or One-Time PIN).

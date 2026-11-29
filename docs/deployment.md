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

### 5. Protect with Cloudflare Zero Trust Access (Strongly Recommended)

> [!WARNING]
> This template intentionally does **not** ship a custom username/password login system. If you deploy the Worker publicly without Cloudflare Zero Trust Access, anyone who discovers your URL can read or clear your D1 financial database (`/api/*`).

Protect your deployed app at the edge **and** enable defense-in-depth JWT verification inside the Worker:

1. Open the Cloudflare Zero Trust dashboard → **Access → Applications → Add an application → Self-hosted**.
2. Enter your deployed hostname (custom domain or `*.workers.dev`).
3. Add an **Allow** policy restricted to your family members' email addresses (e.g., via Google SSO or Email One-Time PIN).
4. Copy the **Application Audience (AUD) Tag** from the Access application's Overview tab and note your **Team Domain** (e.g., `https://your-team.cloudflareaccess.com`).
5. Configure the Worker to cryptographically verify `Cf-Access-Jwt-Assertion` on every `/api/*` request:

```bash
npx wrangler secret put CF_ACCESS_TEAM_DOMAIN
# Enter: https://your-team.cloudflareaccess.com

npx wrangler secret put CF_ACCESS_AUD
# Enter: <your-application-audience-aud-tag>
```

> [!TIP]
> If you attach a custom domain (e.g., `budget.yourdomain.com`) behind Cloudflare Access, set `"workers_dev": false` in `wrangler.json` so your Worker isn't also reachable via an unprotected `*.workers.dev` URL.
>
> When both `CF_ACCESS_TEAM_DOMAIN` and `CF_ACCESS_AUD` are set, `src/worker/index.ts` verifies the RS256 JWT signature against your team's `/cdn-cgi/access/certs` JWKS before touching D1—so even a misconfigured route or bypass attempt returns `401 Unauthorized`. When neither variable is set (e.g., local `wrangler dev`), JWT verification is skipped automatically.

---

## Option 3: Public Interactive Demo (Cloudflare Worker Without D1)

To host a public showcase demo where every visitor gets their own isolated browser sandbox (no shared D1 database):

1. Connect the repository to a Cloudflare Worker (**Workers & Pages → Create → Import a repository**).
2. Under **Settings → Build → Variables and secrets** (Build variables), add:
   - `EXPENSE_TRACKER_DEMO_MODE` = `true`
3. Set the build and deploy commands:
   - **Build command**: `npm run build`
   - **Deploy command**: `npx wrangler deploy -c wrangler.demo.json`

When `EXPENSE_TRACKER_DEMO_MODE=true` is set at build time, the app automatically preloads the 3-month generic sample dataset on first visit and shows an **Interactive Demo Mode** banner. Because `wrangler.demo.json` omits the D1 binding, `/api/*` cleanly returns `503` and all visitor edits stay strictly inside their own browser's `localStorage`.

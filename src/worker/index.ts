/// <reference types="@cloudflare/workers-types" />

import { verifyCloudflareAccessRequest } from './accessAuth';

export interface Env {
  DB?: D1Database;
  ASSETS: Fetcher;
  /** Optional Cloudflare Zero Trust team domain (e.g., https://your-team.cloudflareaccess.com) */
  CF_ACCESS_TEAM_DOMAIN?: string;
  /** Optional Cloudflare Zero Trust Access Application Audience (AUD) tag */
  CF_ACCESS_AUD?: string;
}

// Helper to initialize D1 database schema if tables do not exist
async function initTables(db: D1Database): Promise<void> {
  await db.batch([
    db.prepare(`
      CREATE TABLE IF NOT EXISTS transactions (
        id TEXT PRIMARY KEY,
        date TEXT NOT NULL,
        description TEXT NOT NULL,
        amount REAL NOT NULL,
        category TEXT NOT NULL,
        type TEXT NOT NULL,
        sourceAccount TEXT NOT NULL,
        isManualCategory INTEGER DEFAULT 0,
        isExcluded INTEGER DEFAULT 0,
        createdAt TEXT DEFAULT CURRENT_TIMESTAMP
      )
    `),
    db.prepare(`
      CREATE TABLE IF NOT EXISTS loaded_files (
        fileName TEXT PRIMARY KEY,
        accountName TEXT NOT NULL,
        count INTEGER NOT NULL,
        createdAt TEXT DEFAULT CURRENT_TIMESTAMP
      )
    `),
    db.prepare(`
      CREATE TABLE IF NOT EXISTS custom_rules (
        id TEXT PRIMARY KEY,
        pattern TEXT NOT NULL,
        category TEXT NOT NULL,
        type TEXT NOT NULL,
        matchType TEXT NOT NULL,
        priority INTEGER DEFAULT 10,
        source TEXT DEFAULT 'custom',
        createdAt TEXT DEFAULT CURRENT_TIMESTAMP
      )
    `),
  ]);

  try {
    await db.prepare('ALTER TABLE transactions ADD COLUMN isExcluded INTEGER DEFAULT 0').run();
  } catch {
    // Column already exists
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    // API Routes for Cloudflare D1 persistence
    if (url.pathname.startsWith('/api/')) {
      if (!env.DB) {
        return Response.json({ error: 'D1 database not configured; running in local browser mode.' }, { status: 503 });
      }

      const auth = await verifyCloudflareAccessRequest(request, {
        teamDomain: env.CF_ACCESS_TEAM_DOMAIN,
        expectedAud: env.CF_ACCESS_AUD,
      });
      if (!auth.ok) {
        return Response.json({ error: auth.error }, { status: auth.status });
      }

      try {
        await initTables(env.DB);

        // GET /api/data -> Fetch all persisted state (transactions, loaded files, custom rules)
        if (url.pathname === '/api/data' && request.method === 'GET') {
          const [txResult, filesResult, rulesResult] = await Promise.all([
            env.DB.prepare(
              'SELECT id, date, description, amount, category, type, sourceAccount, isManualCategory, isExcluded FROM transactions ORDER BY date DESC'
            ).all(),
            env.DB.prepare('SELECT fileName, accountName, count FROM loaded_files').all(),
            env.DB.prepare(
              'SELECT id, pattern, category, type, matchType, priority, source FROM custom_rules ORDER BY priority ASC'
            ).all(),
          ]);

          const transactions = (txResult.results || []).map((t: Record<string, any>) => ({
            ...t,
            isManualCategory: Boolean(t.isManualCategory),
            isExcluded: Boolean(t.isExcluded),
          }));

          return Response.json({
            transactions,
            files: filesResult.results || [],
            rules: rulesResult.results || [],
          });
        }

        // POST /api/transactions -> Upsert batch of transactions
        if (url.pathname === '/api/transactions' && request.method === 'POST') {
          const body: any = await request.json();
          const txs = Array.isArray(body) ? body : [];

          if (txs.length > 0) {
            const stmts = txs.map(t =>
              env.DB.prepare(
                `
                INSERT INTO transactions (id, date, description, amount, category, type, sourceAccount, isManualCategory, isExcluded)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(id) DO UPDATE SET
                  date=excluded.date,
                  description=excluded.description,
                  amount=excluded.amount,
                  category=excluded.category,
                  type=excluded.type,
                  sourceAccount=excluded.sourceAccount,
                  isManualCategory=excluded.isManualCategory,
                  isExcluded=excluded.isExcluded
              `
              ).bind(
                t.id,
                t.date,
                t.description,
                t.amount,
                t.category,
                t.type,
                t.sourceAccount || 'Imported Account',
                t.isManualCategory ? 1 : 0,
                t.isExcluded ? 1 : 0
              )
            );

            // Execute in batches of 100 statements
            for (let i = 0; i < stmts.length; i += 100) {
              await env.DB.batch(stmts.slice(i, i + 100));
            }
          }

          return Response.json({ success: true, count: txs.length });
        }

        // POST /api/transactions/edit -> Update single transaction
        if (url.pathname === '/api/transactions/edit' && request.method === 'POST') {
          const t: any = await request.json();
          if (t && t.id) {
            await env.DB.prepare(
              `
              INSERT INTO transactions (id, date, description, amount, category, type, sourceAccount, isManualCategory, isExcluded)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
              ON CONFLICT(id) DO UPDATE SET
                date=excluded.date,
                description=excluded.description,
                amount=excluded.amount,
                category=excluded.category,
                type=excluded.type,
                sourceAccount=excluded.sourceAccount,
                isManualCategory=excluded.isManualCategory,
                isExcluded=excluded.isExcluded
            `
            )
              .bind(
                t.id,
                t.date,
                t.description,
                t.amount,
                t.category,
                t.type,
                t.sourceAccount || 'Imported Account',
                t.isManualCategory ? 1 : 0,
                t.isExcluded ? 1 : 0
              )
              .run();
          }

          return Response.json({ success: true });
        }

        // POST /api/transactions/delete -> Delete single transaction
        if (url.pathname === '/api/transactions/delete' && request.method === 'POST') {
          const { id }: any = await request.json();
          if (id) {
            await env.DB.prepare('DELETE FROM transactions WHERE id = ?').bind(id).run();
          }
          return Response.json({ success: true });
        }

        // POST /api/files -> Sync loaded files metadata
        if (url.pathname === '/api/files' && request.method === 'POST') {
          const body: any = await request.json();
          const files = Array.isArray(body) ? body : [];

          if (files.length > 0) {
            const stmts = files.map(f =>
              env.DB.prepare(
                `
                INSERT INTO loaded_files (fileName, accountName, count)
                VALUES (?, ?, ?)
                ON CONFLICT(fileName) DO UPDATE SET
                  accountName=excluded.accountName,
                  count=excluded.count
              `
              ).bind(f.fileName, f.accountName, f.count)
            );
            await env.DB.batch(stmts);
          }

          return Response.json({ success: true });
        }

        // POST /api/rules -> Save custom categorization rule
        if (url.pathname === '/api/rules' && request.method === 'POST') {
          const rule: any = await request.json();
          if (rule && rule.id) {
            await env.DB.prepare(
              `
              INSERT INTO custom_rules (id, pattern, category, type, matchType, priority, source)
              VALUES (?, ?, ?, ?, ?, ?, ?)
              ON CONFLICT(id) DO UPDATE SET
                pattern=excluded.pattern,
                category=excluded.category,
                type=excluded.type,
                matchType=excluded.matchType,
                priority=excluded.priority,
                source=excluded.source
            `
            )
              .bind(
                rule.id,
                rule.pattern,
                rule.category,
                rule.type,
                rule.matchType || 'contains',
                rule.priority || 10,
                rule.source || 'custom'
              )
              .run();
          }

          return Response.json({ success: true });
        }

        // POST /api/rules/delete -> Delete custom rule
        if (url.pathname === '/api/rules/delete' && request.method === 'POST') {
          const { id }: any = await request.json();
          if (id) {
            await env.DB.prepare('DELETE FROM custom_rules WHERE id = ?').bind(id).run();
          }
          return Response.json({ success: true });
        }

        // POST /api/clear -> Clear all transactions and loaded files
        if (url.pathname === '/api/clear' && request.method === 'POST') {
          await env.DB.batch([env.DB.prepare('DELETE FROM transactions'), env.DB.prepare('DELETE FROM loaded_files')]);
          return Response.json({ success: true });
        }

        return Response.json({ error: 'Not Found' }, { status: 404 });
      } catch (err: any) {
        console.error('D1 API Error:', err);
        return Response.json({ error: err.message || 'Internal Server Error' }, { status: 500 });
      }
    }

    // Fallback: Serve React SPA static assets for non-API requests
    return env.ASSETS.fetch(request);
  },
};

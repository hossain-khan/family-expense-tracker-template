import { describe, it, expect, vi, beforeEach } from 'vitest';
import worker, { Env } from '../index';

interface PreparedCall {
  sql: string;
  boundArgs: unknown[];
}

function createMockD1(options?: {
  txResults?: Record<string, unknown>[];
  fileResults?: Record<string, unknown>[];
  ruleResults?: Record<string, unknown>[];
  throwOnAlter?: boolean;
  throwOnBatch?: Error;
}) {
  const preparedCalls: PreparedCall[] = [];
  const batchCalls: PreparedCall[][] = [];

  const prepare = vi.fn((sql: string) => {
    const call: PreparedCall = { sql, boundArgs: [] };
    preparedCalls.push(call);

    const stmt = {
      __call: call,
      bind: vi.fn((...args: unknown[]) => {
        call.boundArgs = args;
        return stmt;
      }),
      all: vi.fn(async () => {
        if (sql.includes('FROM transactions')) {
          return { results: options?.txResults ?? [] };
        }
        if (sql.includes('FROM loaded_files')) {
          return { results: options?.fileResults ?? [] };
        }
        if (sql.includes('FROM custom_rules')) {
          return { results: options?.ruleResults ?? [] };
        }
        return { results: [] };
      }),
      run: vi.fn(async () => {
        if (sql.includes('ALTER TABLE') && options?.throwOnAlter) {
          throw new Error('duplicate column name: isExcluded');
        }
        return { success: true };
      }),
    };

    return stmt;
  });

  const batch = vi.fn(async (stmts: Array<{ __call: PreparedCall }>) => {
    if (options?.throwOnBatch) {
      throw options.throwOnBatch;
    }
    batchCalls.push(stmts.map(s => s.__call));
    return [];
  });

  const db = { prepare, batch } as unknown as D1Database;
  return { db, prepare, batch, preparedCalls, batchCalls };
}

function createEnv(db: D1Database): Env {
  return {
    DB: db,
    ASSETS: {
      fetch: vi.fn().mockResolvedValue(new Response('SPA OK')),
    } as unknown as Fetcher,
  };
}

describe('Cloudflare Worker D1 API routes', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('GET /api/data returns mapped transactions, files, and rules (and tolerates existing isExcluded column)', async () => {
    const { db } = createMockD1({
      throwOnAlter: true,
      txResults: [
        {
          id: 'tx-1',
          date: '2026-03-01',
          description: 'Grocery Store',
          amount: 84.5,
          category: 'Groceries & Food',
          type: 'expense',
          sourceAccount: 'Checking',
          isManualCategory: 1,
          isExcluded: 0,
        },
        {
          id: 'tx-2',
          date: '2026-03-02',
          description: 'Internal Transfer',
          amount: 500,
          category: 'Transfers',
          type: 'transfer',
          sourceAccount: 'Checking',
          isManualCategory: 0,
          isExcluded: 1,
        },
      ],
      fileResults: [{ fileName: 'march.csv', accountName: 'Checking', count: 2 }],
      ruleResults: [
        {
          id: 'r-1',
          pattern: 'GROCERY',
          category: 'Groceries & Food',
          type: 'expense',
          matchType: 'contains',
          priority: 10,
          source: 'custom',
        },
      ],
    });

    const res = await worker.fetch(new Request('https://budget.example.com/api/data'), createEnv(db));
    expect(res.status).toBe(200);
    const data = await res.json();

    expect(data.transactions).toHaveLength(2);
    expect(data.transactions[0].isManualCategory).toBe(true);
    expect(data.transactions[0].isExcluded).toBe(false);
    expect(data.transactions[1].isManualCategory).toBe(false);
    expect(data.transactions[1].isExcluded).toBe(true);
    expect(data.files).toEqual([{ fileName: 'march.csv', accountName: 'Checking', count: 2 }]);
    expect(data.rules).toHaveLength(1);
  });

  it('POST /api/transactions chunks batches of >100 transactions and handles non-array payloads', async () => {
    const { db, batchCalls } = createMockD1();
    const env = createEnv(db);

    const txs = Array.from({ length: 105 }, (_, i) => ({
      id: `tx-${i}`,
      date: '2026-03-01',
      description: `Merchant ${i}`,
      amount: 10 + i,
      category: 'Shopping & Retail',
      type: 'expense',
      sourceAccount: i === 0 ? '' : 'Checking',
      isManualCategory: i === 0,
      isExcluded: i === 1,
    }));

    const res = await worker.fetch(
      new Request('https://budget.example.com/api/transactions', {
        method: 'POST',
        body: JSON.stringify(txs),
      }),
      env
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ success: true, count: 105 });
    // 1st batch is initTables (3 stmts), 2nd is 100 tx inserts, 3rd is 5 tx inserts
    expect(batchCalls).toHaveLength(3);
    expect(batchCalls[1]).toHaveLength(100);
    expect(batchCalls[2]).toHaveLength(5);
    expect(batchCalls[1][0].boundArgs[6]).toBe('Imported Account');
    expect(batchCalls[1][0].boundArgs[7]).toBe(1);
    expect(batchCalls[1][1].boundArgs[8]).toBe(1);

    // Non-array body returns count 0 cleanly
    const emptyRes = await worker.fetch(
      new Request('https://budget.example.com/api/transactions', {
        method: 'POST',
        body: JSON.stringify({ invalid: true }),
      }),
      env
    );
    expect(emptyRes.status).toBe(200);
    expect(await emptyRes.json()).toEqual({ success: true, count: 0 });
  });

  it('POST /api/transactions/edit upserts a single transaction and ignores payloads without id', async () => {
    const { db, preparedCalls } = createMockD1();
    const env = createEnv(db);

    const res = await worker.fetch(
      new Request('https://budget.example.com/api/transactions/edit', {
        method: 'POST',
        body: JSON.stringify({
          id: 'tx-edit-1',
          date: '2026-03-10',
          description: 'Edited Merchant',
          amount: 42.5,
          category: 'Dining & Takeout',
          type: 'expense',
          isManualCategory: true,
          isExcluded: false,
        }),
      }),
      env
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ success: true });
    const editCall = preparedCalls.find(c => c.sql.includes('INSERT INTO transactions'));
    expect(editCall?.boundArgs).toEqual([
      'tx-edit-1',
      '2026-03-10',
      'Edited Merchant',
      42.5,
      'Dining & Takeout',
      'expense',
      'Imported Account',
      1,
      0,
    ]);

    const noIdRes = await worker.fetch(
      new Request('https://budget.example.com/api/transactions/edit', {
        method: 'POST',
        body: JSON.stringify({ description: 'Missing ID' }),
      }),
      env
    );
    expect(noIdRes.status).toBe(200);
  });

  it('POST /api/transactions/delete deletes by id and handles missing id', async () => {
    const { db, preparedCalls } = createMockD1();
    const env = createEnv(db);

    const res = await worker.fetch(
      new Request('https://budget.example.com/api/transactions/delete', {
        method: 'POST',
        body: JSON.stringify({ id: 'tx-del-1' }),
      }),
      env
    );
    expect(res.status).toBe(200);
    expect(
      preparedCalls.some(c => c.sql.includes('DELETE FROM transactions WHERE id = ?') && c.boundArgs[0] === 'tx-del-1')
    ).toBe(true);

    const emptyRes = await worker.fetch(
      new Request('https://budget.example.com/api/transactions/delete', {
        method: 'POST',
        body: JSON.stringify({}),
      }),
      env
    );
    expect(emptyRes.status).toBe(200);
  });

  it('POST /api/files syncs loaded file metadata and handles empty arrays', async () => {
    const { db, batchCalls } = createMockD1();
    const env = createEnv(db);

    const res = await worker.fetch(
      new Request('https://budget.example.com/api/files', {
        method: 'POST',
        body: JSON.stringify([{ fileName: 'stmt.csv', accountName: 'Checking', count: 12 }]),
      }),
      env
    );
    expect(res.status).toBe(200);
    expect(batchCalls[1][0].boundArgs).toEqual(['stmt.csv', 'Checking', 12]);

    const emptyRes = await worker.fetch(
      new Request('https://budget.example.com/api/files', {
        method: 'POST',
        body: JSON.stringify([]),
      }),
      env
    );
    expect(emptyRes.status).toBe(200);
  });

  it('POST /api/rules saves custom rules with defaults and POST /api/rules/delete removes them', async () => {
    const { db, preparedCalls } = createMockD1();
    const env = createEnv(db);

    const saveRes = await worker.fetch(
      new Request('https://budget.example.com/api/rules', {
        method: 'POST',
        body: JSON.stringify({
          id: 'rule-1',
          pattern: 'COSTCO',
          category: 'Groceries & Food',
          type: 'expense',
        }),
      }),
      env
    );
    expect(saveRes.status).toBe(200);
    const ruleInsert = preparedCalls.find(c => c.sql.includes('INSERT INTO custom_rules'));
    expect(ruleInsert?.boundArgs).toEqual([
      'rule-1',
      'COSTCO',
      'Groceries & Food',
      'expense',
      'contains',
      10,
      'custom',
    ]);

    const delRes = await worker.fetch(
      new Request('https://budget.example.com/api/rules/delete', {
        method: 'POST',
        body: JSON.stringify({ id: 'rule-1' }),
      }),
      env
    );
    expect(delRes.status).toBe(200);
    expect(
      preparedCalls.some(c => c.sql.includes('DELETE FROM custom_rules WHERE id = ?') && c.boundArgs[0] === 'rule-1')
    ).toBe(true);
  });

  it('POST /api/clear deletes all transactions and loaded files', async () => {
    const { db, batchCalls } = createMockD1();
    const res = await worker.fetch(
      new Request('https://budget.example.com/api/clear', { method: 'POST' }),
      createEnv(db)
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ success: true });
    expect(batchCalls[1].map(c => c.sql)).toEqual(['DELETE FROM transactions', 'DELETE FROM loaded_files']);
  });

  it('returns 404 for unknown API routes and 500 when D1 throws an unexpected error', async () => {
    const { db } = createMockD1();
    const notFoundRes = await worker.fetch(new Request('https://budget.example.com/api/unknown'), createEnv(db));
    expect(notFoundRes.status).toBe(404);

    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { db: failingDb } = createMockD1({ throwOnBatch: new Error('D1 unavailable') });
    const errorRes = await worker.fetch(new Request('https://budget.example.com/api/data'), createEnv(failingDb));
    expect(errorRes.status).toBe(500);
    expect(await errorRes.json()).toEqual({ error: 'D1 unavailable' });
    expect(consoleSpy).toHaveBeenCalled();
  });
});

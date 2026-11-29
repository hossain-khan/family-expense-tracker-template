import { describe, it, expect, vi, beforeEach, beforeAll } from 'vitest';
import { clearJwksCache, normalizeTeamDomain, verifyCloudflareAccessRequest } from '../accessAuth';
import worker, { Env } from '../index';

function toBase64Url(input: string | Uint8Array): string {
  const bytes = typeof input === 'string' ? new TextEncoder().encode(input) : input;
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

async function signJwt(
  privateKey: CryptoKey,
  header: Record<string, unknown>,
  payload: Record<string, unknown>
): Promise<string> {
  const headerB64 = toBase64Url(JSON.stringify(header));
  const payloadB64 = toBase64Url(JSON.stringify(payload));
  const signingInput = new TextEncoder().encode(`${headerB64}.${payloadB64}`);
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', privateKey, signingInput);
  return `${headerB64}.${payloadB64}.${toBase64Url(new Uint8Array(sig))}`;
}

describe('Cloudflare Zero Trust Access JWT Verification', () => {
  const TEAM_DOMAIN = 'https://my-family.cloudflareaccess.com';
  const EXPECTED_AUD = 'test-aud-tag-12345';
  const KID = 'key-1';

  let keyPair: CryptoKeyPair;
  let publicJwk: JsonWebKey & { kid: string };
  const fetchMock = vi.fn();

  beforeAll(async () => {
    keyPair = await crypto.subtle.generateKey(
      {
        name: 'RSASSA-PKCS1-v1_5',
        modulusLength: 2048,
        publicExponent: new Uint8Array([1, 0, 1]),
        hash: 'SHA-256',
      },
      true,
      ['sign', 'verify']
    );
    const exported = await crypto.subtle.exportKey('jwk', keyPair.publicKey);
    publicJwk = { ...exported, kid: KID };
  });

  beforeEach(() => {
    clearJwksCache();
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({ keys: [publicJwk] }),
    });
  });

  it('normalizes team domain with or without scheme and trailing slash', () => {
    expect(normalizeTeamDomain('my-family.cloudflareaccess.com/')).toBe(TEAM_DOMAIN);
    expect(normalizeTeamDomain('https://my-family.cloudflareaccess.com///')).toBe(TEAM_DOMAIN);
  });

  it('skips verification when neither CF_ACCESS_TEAM_DOMAIN nor CF_ACCESS_AUD is set', async () => {
    const req = new Request('https://budget.example.com/api/data');
    const result = await verifyCloudflareAccessRequest(req, {});
    expect(result).toEqual({ ok: true, skipped: true });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('fails closed with 500 if only one of CF_ACCESS_TEAM_DOMAIN or CF_ACCESS_AUD is set', async () => {
    const req = new Request('https://budget.example.com/api/data');
    const result = await verifyCloudflareAccessRequest(req, { teamDomain: TEAM_DOMAIN });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.status).toBe(500);
      expect(result.error).toContain('misconfigured');
    }
  });

  it('rejects requests missing Cf-Access-Jwt-Assertion header with 401', async () => {
    const req = new Request('https://budget.example.com/api/data');
    const result = await verifyCloudflareAccessRequest(req, {
      teamDomain: TEAM_DOMAIN,
      expectedAud: EXPECTED_AUD,
    });
    expect(result).toEqual({
      ok: false,
      status: 401,
      error: 'Unauthorized: missing Cloudflare Access token.',
    });
  });

  it('accepts a valid RS256 Cloudflare Access JWT and caches JWKS', async () => {
    const now = Math.floor(Date.now() / 1000);
    const token = await signJwt(
      keyPair.privateKey,
      { alg: 'RS256', kid: KID },
      { iss: TEAM_DOMAIN, aud: [EXPECTED_AUD], exp: now + 300, email: 'parent@example.com' }
    );

    const req = new Request('https://budget.example.com/api/data', {
      headers: { 'Cf-Access-Jwt-Assertion': token },
    });

    const first = await verifyCloudflareAccessRequest(req, {
      teamDomain: 'my-family.cloudflareaccess.com',
      expectedAud: EXPECTED_AUD,
    });
    expect(first.ok).toBe(true);
    if (first.ok) {
      expect(first.payload?.email).toBe('parent@example.com');
    }

    // Second call should reuse cached JWKS
    const second = await verifyCloudflareAccessRequest(req, {
      teamDomain: TEAM_DOMAIN,
      expectedAud: EXPECTED_AUD,
    });
    expect(second.ok).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(`${TEAM_DOMAIN}/cdn-cgi/access/certs`);
  });

  it('rejects expired tokens, wrong audience, wrong issuer, and tampered signatures', async () => {
    const now = Math.floor(Date.now() / 1000);

    const expiredToken = await signJwt(
      keyPair.privateKey,
      { alg: 'RS256', kid: KID },
      { iss: TEAM_DOMAIN, aud: [EXPECTED_AUD], exp: now - 10 }
    );
    const expiredRes = await verifyCloudflareAccessRequest(
      new Request('https://budget.example.com/api/data', { headers: { 'Cf-Access-Jwt-Assertion': expiredToken } }),
      { teamDomain: TEAM_DOMAIN, expectedAud: EXPECTED_AUD }
    );
    expect(expiredRes).toEqual({ ok: false, status: 401, error: 'Unauthorized: token expired.' });

    const wrongAudToken = await signJwt(
      keyPair.privateKey,
      { alg: 'RS256', kid: KID },
      { iss: TEAM_DOMAIN, aud: ['other-aud'], exp: now + 300 }
    );
    const wrongAudRes = await verifyCloudflareAccessRequest(
      new Request('https://budget.example.com/api/data', { headers: { 'Cf-Access-Jwt-Assertion': wrongAudToken } }),
      { teamDomain: TEAM_DOMAIN, expectedAud: EXPECTED_AUD }
    );
    expect(wrongAudRes).toEqual({ ok: false, status: 401, error: 'Unauthorized: token audience mismatch.' });

    const wrongIssToken = await signJwt(
      keyPair.privateKey,
      { alg: 'RS256', kid: KID },
      { iss: 'https://evil.cloudflareaccess.com', aud: [EXPECTED_AUD], exp: now + 300 }
    );
    const wrongIssRes = await verifyCloudflareAccessRequest(
      new Request('https://budget.example.com/api/data', { headers: { 'Cf-Access-Jwt-Assertion': wrongIssToken } }),
      { teamDomain: TEAM_DOMAIN, expectedAud: EXPECTED_AUD }
    );
    expect(wrongIssRes).toEqual({ ok: false, status: 401, error: 'Unauthorized: token issuer mismatch.' });

    const validToken = await signJwt(
      keyPair.privateKey,
      { alg: 'RS256', kid: KID },
      { iss: TEAM_DOMAIN, aud: [EXPECTED_AUD], exp: now + 300 }
    );
    const [h, p, s] = validToken.split('.');
    const tamperedSig = `${s.slice(0, -2)}${s.endsWith('aa') ? 'bb' : 'aa'}`;
    const tamperedRes = await verifyCloudflareAccessRequest(
      new Request('https://budget.example.com/api/data', {
        headers: { 'Cf-Access-Jwt-Assertion': `${h}.${p}.${tamperedSig}` },
      }),
      { teamDomain: TEAM_DOMAIN, expectedAud: EXPECTED_AUD }
    );
    expect(tamperedRes).toEqual({ ok: false, status: 401, error: 'Unauthorized: invalid token signature.' });
  });

  it('blocks unauthorized /api/* requests in Worker fetch() before touching D1', async () => {
    const mockDb = {
      batch: vi.fn(),
      prepare: vi.fn(),
    } as unknown as D1Database;
    const mockAssets = {
      fetch: vi.fn().mockResolvedValue(new Response('SPA OK')),
    } as unknown as Fetcher;

    const env: Env = {
      DB: mockDb,
      ASSETS: mockAssets,
      CF_ACCESS_TEAM_DOMAIN: TEAM_DOMAIN,
      CF_ACCESS_AUD: EXPECTED_AUD,
    };

    const apiRes = await worker.fetch(new Request('https://budget.example.com/api/data'), env);
    expect(apiRes.status).toBe(401);
    expect(mockDb.batch).not.toHaveBeenCalled();

    // Non-API asset requests pass through to ASSETS (protected at edge by Cloudflare Access)
    const assetRes = await worker.fetch(new Request('https://budget.example.com/'), env);
    expect(assetRes.status).toBe(200);
    expect(mockAssets.fetch).toHaveBeenCalledTimes(1);
  });

  it('returns 503 cleanly on /api/* when D1 binding is omitted (demo/static Worker mode)', async () => {
    const mockAssets = {
      fetch: vi.fn().mockResolvedValue(new Response('SPA OK')),
    } as unknown as Fetcher;

    const env: Env = {
      ASSETS: mockAssets,
    };

    const apiRes = await worker.fetch(new Request('https://demo.example.com/api/data'), env);
    expect(apiRes.status).toBe(503);

    const assetRes = await worker.fetch(new Request('https://demo.example.com/'), env);
    expect(assetRes.status).toBe(200);
  });
});

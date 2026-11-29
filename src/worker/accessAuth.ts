interface JwkKey extends JsonWebKey {
  kid?: string;
}

interface JwksResponse {
  keys?: JwkKey[];
}

interface JwtHeader {
  alg?: string;
  kid?: string;
}

export interface AccessJwtPayload {
  aud?: string | string[];
  iss?: string;
  exp?: number;
  nbf?: number;
  email?: string;
  sub?: string;
}

export type AccessAuthResult =
  { ok: true; skipped?: boolean; payload?: AccessJwtPayload } | { ok: false; status: 401 | 500; error: string };

const JWKS_CACHE_TTL_MS = 5 * 60 * 1000;
const jwksCache = new Map<string, { keys: JwkKey[]; fetchedAt: number }>();

export function clearJwksCache(): void {
  jwksCache.clear();
}

export function normalizeTeamDomain(teamDomain: string): string {
  const trimmed = teamDomain.trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

function base64UrlToUint8Array(input: string): Uint8Array {
  const padded = input
    .replace(/-/g, '+')
    .replace(/_/g, '/')
    .padEnd(Math.ceil(input.length / 4) * 4, '=');
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function decodeBase64UrlJson<T>(segment: string): T | null {
  try {
    const text = new TextDecoder().decode(base64UrlToUint8Array(segment));
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

async function fetchJwks(teamDomain: string, forceRefresh = false): Promise<JwkKey[]> {
  const cached = jwksCache.get(teamDomain);
  if (!forceRefresh && cached && Date.now() - cached.fetchedAt < JWKS_CACHE_TTL_MS) {
    return cached.keys;
  }

  const res = await fetch(`${teamDomain}/cdn-cgi/access/certs`);
  if (!res.ok) {
    throw new Error(`Failed to fetch Cloudflare Access certs (${res.status})`);
  }

  const data = (await res.json()) as JwksResponse;
  const keys = Array.isArray(data.keys) ? data.keys : [];
  jwksCache.set(teamDomain, { keys, fetchedAt: Date.now() });
  return keys;
}

/**
 * Verifies a Cloudflare Zero Trust Access JWT (`Cf-Access-Jwt-Assertion`) using Web Crypto (RS256).
 *
 * - If neither `teamDomain` nor `expectedAud` is configured, verification is skipped (local/unconfigured mode).
 * - If only one is configured, fails closed with 500 to prevent silent misconfiguration.
 * - If both are configured, requires a valid, unexpired RS256 JWT matching `iss` and `aud`.
 */
export async function verifyCloudflareAccessRequest(
  request: Request,
  config: { teamDomain?: string; expectedAud?: string }
): Promise<AccessAuthResult> {
  const rawDomain = config.teamDomain?.trim() || '';
  const expectedAud = config.expectedAud?.trim() || '';

  if (!rawDomain && !expectedAud) {
    return { ok: true, skipped: true };
  }

  if (!rawDomain || !expectedAud) {
    return {
      ok: false,
      status: 500,
      error: 'Cloudflare Access misconfigured: both CF_ACCESS_TEAM_DOMAIN and CF_ACCESS_AUD must be set.',
    };
  }

  const token = request.headers.get('Cf-Access-Jwt-Assertion')?.trim();
  if (!token) {
    return { ok: false, status: 401, error: 'Unauthorized: missing Cloudflare Access token.' };
  }

  const parts = token.split('.');
  if (parts.length !== 3) {
    return { ok: false, status: 401, error: 'Unauthorized: malformed Cloudflare Access token.' };
  }

  const [headerB64, payloadB64, signatureB64] = parts;
  const header = decodeBase64UrlJson<JwtHeader>(headerB64);
  const payload = decodeBase64UrlJson<AccessJwtPayload>(payloadB64);

  if (!header || !payload || header.alg !== 'RS256' || !header.kid) {
    return { ok: false, status: 401, error: 'Unauthorized: invalid Cloudflare Access token header or payload.' };
  }

  const normalizedDomain = normalizeTeamDomain(rawDomain);
  const nowSec = Math.floor(Date.now() / 1000);

  if (payload.iss !== normalizedDomain) {
    return { ok: false, status: 401, error: 'Unauthorized: token issuer mismatch.' };
  }

  const audiences = Array.isArray(payload.aud) ? payload.aud : payload.aud ? [payload.aud] : [];
  if (!audiences.includes(expectedAud)) {
    return { ok: false, status: 401, error: 'Unauthorized: token audience mismatch.' };
  }

  if (typeof payload.exp !== 'number' || nowSec >= payload.exp) {
    return { ok: false, status: 401, error: 'Unauthorized: token expired.' };
  }

  if (typeof payload.nbf === 'number' && nowSec < payload.nbf) {
    return { ok: false, status: 401, error: 'Unauthorized: token not yet valid.' };
  }

  try {
    let keys = await fetchJwks(normalizedDomain, false);
    let jwk = keys.find(k => k.kid === header.kid);

    // Refresh once on unknown kid to handle Cloudflare Access key rotation
    if (!jwk) {
      keys = await fetchJwks(normalizedDomain, true);
      jwk = keys.find(k => k.kid === header.kid);
    }

    if (!jwk) {
      return { ok: false, status: 401, error: 'Unauthorized: signing key not found.' };
    }

    const cryptoKey = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, [
      'verify',
    ]);

    const signingInput = new TextEncoder().encode(`${headerB64}.${payloadB64}`);
    const signatureBytes = base64UrlToUint8Array(signatureB64);
    const isValid = await crypto.subtle.verify(
      'RSASSA-PKCS1-v1_5',
      cryptoKey,
      signatureBytes.buffer as ArrayBuffer,
      signingInput
    );

    if (!isValid) {
      return { ok: false, status: 401, error: 'Unauthorized: invalid token signature.' };
    }

    return { ok: true, payload };
  } catch (err) {
    console.error('Cloudflare Access JWT verification failed:', err);
    return { ok: false, status: 401, error: 'Unauthorized: failed to verify Cloudflare Access token.' };
  }
}

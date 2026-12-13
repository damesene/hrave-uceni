/**
 * The session (accounts plan, A4): a signed cookie, nothing stored per
 * session. The payload names the user's folder, the user's sessionVersion
 * when it was made and when it ends; HMAC-SHA256 with `SESSION_KEY` (a
 * secret in the Cloudflare settings) signs it. Bumping `sessionVersion` in
 * user.json ends every older cookie ("log out everywhere").
 */
import { fromBase64, sameBytes, toBase64 } from './password.js';

export const SESSION_COOKIE = 'hu_session';
export const SESSION_DAYS = 60;
/** Without "Zůstat přihlášený" the cookie ends with the browser, the payload after a day. */
export const SHORT_SESSION_HOURS = 24;

export interface Session {
  /** The user's folder in R2. */
  user: string;
  version: number;
  /** Ends (ms since 1970). */
  expires: number;
}

const toUrl = (b64: string) => b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromUrl = (s: string) => {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/');
  return b64 + '='.repeat((4 - (b64.length % 4)) % 4);
};

async function hmac(secret: string, data: string): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  return new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(data)));
}

export async function signSession(session: Session, secret: string): Promise<string> {
  const payload = toUrl(
    toBase64(
      new TextEncoder().encode(
        JSON.stringify({ u: session.user, v: session.version, e: session.expires }),
      ),
    ),
  );
  return `${payload}.${toUrl(toBase64(await hmac(secret, payload)))}`;
}

/** The session in a cookie value, or null when it is not signed by `secret`, broken or ended. */
export async function readSession(
  value: string,
  secret: string,
  now: number,
): Promise<Session | null> {
  const [payload, signature, ...rest] = value.split('.');
  if (!payload || !signature || rest.length > 0 || value.length > 512) return null;
  try {
    if (!sameBytes(await hmac(secret, payload), fromBase64(fromUrl(signature)))) return null;
    const data: unknown = JSON.parse(new TextDecoder().decode(fromBase64(fromUrl(payload))));
    if (typeof data !== 'object' || data === null) return null;
    const { u, v, e } = data as Record<string, unknown>;
    if (typeof u !== 'string' || typeof v !== 'number' || typeof e !== 'number') return null;
    if (e <= now) return null;
    return { user: u, version: v, expires: e };
  } catch {
    return null;
  }
}

/** The value of cookie `name` in a Cookie header. */
export function cookieValue(header: string | null, name: string): string | null {
  if (!header) return null;
  for (const part of header.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return v.join('=');
  }
  return null;
}

/** Set-Cookie for a session; `remember` keeps it 60 days, otherwise until the browser closes. */
export function sessionCookie(value: string, remember: boolean): string {
  const base = `${SESSION_COOKIE}=${value}; Path=/api; HttpOnly; Secure; SameSite=Lax`;
  return remember ? `${base}; Max-Age=${SESSION_DAYS * 86_400}` : base;
}

export const clearedCookie = (): string =>
  `${SESSION_COOKIE}=; Path=/api; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;

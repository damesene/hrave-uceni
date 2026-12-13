/**
 * Password hashes (accounts plan, A4): PBKDF2-SHA256 with a random salt, Web
 * Crypto only, so the API (workerd) and the scripts (Node) run the same code.
 * The iteration count is stored with each hash and fits the free plan's 10 ms
 * of CPU with margin (F0: about 3.4 ms at 10,000 in workerd).
 */
import type { PasswordHash } from '../../src/lib/progress/files.js';

export const PASSWORD_ITERATIONS = 10_000;
/** Workers refuse more (workerd issue 1346). */
export const MAX_ITERATIONS = 100_000;
const SALT_BYTES = 16;
const HASH_BITS = 256;

export const toBase64 = (bytes: Uint8Array): string => btoa(String.fromCharCode(...bytes));
export const fromBase64 = (text: string): Uint8Array =>
  Uint8Array.from(atob(text), (c) => c.charCodeAt(0));

async function derive(password: string, salt: Uint8Array, iterations: number): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password.normalize('NFC')),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations },
    key,
    HASH_BITS,
  );
  return new Uint8Array(bits);
}

export async function hashPassword(
  password: string,
  iterations = PASSWORD_ITERATIONS,
): Promise<PasswordHash> {
  const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES));
  return {
    algorithm: 'PBKDF2-SHA256',
    iterations,
    salt: toBase64(salt),
    hash: toBase64(await derive(password, salt, iterations)),
  };
}

/** Equal bytes, in time that does not depend on where they differ. */
export function sameBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

export async function verifyPassword(password: string, stored: PasswordHash): Promise<boolean> {
  if (stored.iterations > MAX_ITERATIONS) return false;
  const actual = await derive(password, fromBase64(stored.salt), stored.iterations);
  return sameBytes(actual, fromBase64(stored.hash));
}

/** A hash no password matches: an unknown login takes as long as a known one. */
export const DUMMY_HASH: PasswordHash = {
  algorithm: 'PBKDF2-SHA256',
  iterations: PASSWORD_ITERATIONS,
  salt: 'AAAAAAAAAAAAAAAAAAAAAA==',
  hash: 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=',
};

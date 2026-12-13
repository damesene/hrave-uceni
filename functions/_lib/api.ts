/**
 * The API (accounts plan, Code), as plain functions of a Request and the
 * environment, so unit tests call them with an in-memory bucket. The files
 * in `functions/api/` only route to them.
 *
 * The user is only ever the one in the signed cookie, and the grade written
 * is the user's grade from user.json: nothing in a request body names either.
 */
import { applyToHistory, applyToProgress, batchMonths } from '../../src/lib/progress/apply.js';
import { BATCH_LIMITS, parseBatch } from '../../src/lib/progress/batch.js';
import {
  GRADE_PATTERN,
  emptyHistory,
  emptyProgress,
  historyKey,
  isLogin,
  parseHistory,
  parseProgress,
  parseUser,
  parseUsers,
  progressKey,
  userKey,
  usersKey,
  type UserFile,
} from '../../src/lib/progress/files.js';
import { InvalidFile, WriteConflict, readFile, updateFile, type Bucket } from './bucket.js';
import { DUMMY_HASH, verifyPassword } from './password.js';
import {
  SESSION_COOKIE,
  SESSION_DAYS,
  SHORT_SESSION_HOURS,
  clearedCookie,
  cookieValue,
  readSession,
  sessionCookie,
  signSession,
} from './session.js';

export interface Env {
  /** R2: `hrave-uceni-data` in production, `hrave-uceni-preview` in previews. */
  DATA: Bucket;
  /** HMAC key of the session cookie (a secret in the Cloudflare settings). */
  SESSION_KEY: string;
}

/** Failed logins in a row before the wait. */
export const FAILED_LOGINS_BEFORE_WAIT = 5;
export const LOGIN_WAIT_SECONDS = 30;
const MAX_LOGIN_BYTES = 1024;

/** What the app keeps of the account (no hashes, no counters). */
export interface Profile {
  login: string;
  name: string;
  avatar: string;
  grade: string;
}

const profileOf = (user: UserFile): Profile => ({
  login: user.login,
  name: user.name,
  avatar: user.avatar,
  grade: user.grade,
});

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...headers },
  });
}

const error = (status: number, code: string, headers: Record<string, string> = {}) =>
  json({ error: code }, status, headers);

/** Runs a handler; a broken file or a lost write race is logged and answered, never thrown. */
async function guarded(run: () => Promise<Response>): Promise<Response> {
  try {
    return await run();
  } catch (e) {
    if (e instanceof InvalidFile) {
      console.error(`[api] ${e.message}`);
      return error(500, 'invalid-file');
    }
    if (e instanceof WriteConflict) {
      console.error(`[api] ${e.message}`);
      return error(503, 'busy');
    }
    console.error('[api] unexpected', e);
    return error(500, 'internal');
  }
}

/** The body as JSON, at most `limit` bytes; null when it is not. */
async function readJson(request: Request, limit: number): Promise<unknown> {
  if (!(request.headers.get('content-type') ?? '').includes('application/json')) {
    // sendBeacon sends text/plain unless given a Blob with a type; accept both.
    if (!(request.headers.get('content-type') ?? '').includes('text/plain')) return null;
  }
  const text = await request.text();
  if (text.length > limit) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/** The user of the request's cookie, or null (no cookie, bad signature, ended, older sessionVersion). */
async function sessionUser(
  request: Request,
  env: Env,
  now: number,
): Promise<{ folder: string; user: UserFile } | null> {
  const value = cookieValue(request.headers.get('cookie'), SESSION_COOKIE);
  if (!value || !env.SESSION_KEY) return null;
  const session = await readSession(value, env.SESSION_KEY, now);
  if (!session || !isLogin(session.user)) return null;
  const loaded = await readFile(env.DATA, userKey(session.user), parseUser);
  if (!loaded || loaded.value.sessionVersion !== session.version) return null;
  return { folder: session.user, user: loaded.value };
}

/** `POST /api/login` `{ login, password, remember }`. */
export function login(request: Request, env: Env, now = Date.now()): Promise<Response> {
  return guarded(async () => {
    if (!env.SESSION_KEY) {
      console.error('[api] SESSION_KEY is not set');
      return error(500, 'not-configured');
    }
    const body = await readJson(request, MAX_LOGIN_BYTES);
    if (typeof body !== 'object' || body === null) return error(400, 'bad-request');
    const { login: name, password, remember } = body as Record<string, unknown>;
    if (typeof name !== 'string' || typeof password !== 'string') return error(400, 'bad-request');
    if (password.length === 0 || password.length > 200) return error(400, 'bad-request');
    const loginName = name.trim().toLowerCase();

    const users = isLogin(loginName) ? await readFile(env.DATA, usersKey, parseUsers) : null;
    const entry = users?.value.users[loginName];
    const loaded = entry?.active
      ? await readFile(env.DATA, userKey(entry.folder), parseUser)
      : null;
    if (!entry || !loaded) {
      // As long as a real check, so a name cannot be told from a wrong password.
      await verifyPassword(password, DUMMY_HASH);
      return error(401, 'wrong');
    }
    const user = loaded.value;
    if (user.lockedUntil && Date.parse(user.lockedUntil) > now) {
      const wait = Math.ceil((Date.parse(user.lockedUntil) - now) / 1000);
      return error(429, 'wait', { 'retry-after': String(wait) });
    }
    const ok = await verifyPassword(password, user.password);
    const key = userKey(entry.folder);
    if (!ok) {
      await updateFile(
        env.DATA,
        key,
        parseUser,
        () => user,
        (u) => {
          const failedLogins = u.failedLogins + 1;
          const lockedUntil =
            failedLogins >= FAILED_LOGINS_BEFORE_WAIT
              ? new Date(now + LOGIN_WAIT_SECONDS * 1000).toISOString()
              : u.lockedUntil;
          return { ...u, failedLogins, lockedUntil };
        },
      );
      return error(401, 'wrong');
    }
    if (user.failedLogins > 0 || user.lockedUntil) {
      await updateFile(
        env.DATA,
        key,
        parseUser,
        () => user,
        (u) => ({
          ...u,
          failedLogins: 0,
          lockedUntil: null,
        }),
      );
    }
    const keep = remember !== false;
    const expires = now + (keep ? SESSION_DAYS * 24 : SHORT_SESSION_HOURS) * 3_600_000;
    const cookie = await signSession(
      { user: entry.folder, version: user.sessionVersion, expires },
      env.SESSION_KEY,
    );
    // The progress comes along, so the app needs no second request after logging in.
    const stored = await readFile(env.DATA, progressKey(entry.folder, user.grade), parseProgress);
    const progressFile = stored?.value ?? emptyProgress(user.grade, new Date(now).toISOString());
    return json({ profile: profileOf(user), progress: progressFile }, 200, {
      'set-cookie': sessionCookie(cookie, keep),
    });
  });
}

/** `POST /api/logout`: the cookie is cleared (other devices stay logged in; bump sessionVersion for those). */
export function logout(): Promise<Response> {
  return Promise.resolve(
    new Response(null, { status: 204, headers: { 'set-cookie': clearedCookie() } }),
  );
}

/** `GET /api/progress/:grade`: everything the app needs at its start, in one request. */
export function progress(
  request: Request,
  env: Env,
  grade: string,
  now = Date.now(),
): Promise<Response> {
  return guarded(async () => {
    const session = await sessionUser(request, env, now);
    if (!session) return error(401, 'logged-out', { 'set-cookie': clearedCookie() });
    if (!GRADE_PATTERN.test(grade)) return error(400, 'bad-request');
    const loaded = await readFile(env.DATA, progressKey(session.folder, grade), parseProgress);
    const value = loaded?.value ?? emptyProgress(grade, new Date(now).toISOString());
    return json({ profile: profileOf(session.user), progress: value });
  });
}

/**
 * `POST /api/results`: a batch of games and answers, stored in the user's
 * grade: each game in its history month, then progress.json. A batch sent
 * twice is stored once (its id), so the browser may resend after a failure.
 */
export function results(request: Request, env: Env, now = Date.now()): Promise<Response> {
  return guarded(async () => {
    const session = await sessionUser(request, env, now);
    if (!session) return error(401, 'logged-out', { 'set-cookie': clearedCookie() });
    const batch = parseBatch(await readJson(request, BATCH_LIMITS.bytes), now);
    if (!batch) return error(400, 'bad-request');
    const { folder, user } = session;
    const stamp = new Date(now).toISOString();
    for (const month of batchMonths(batch)) {
      await updateFile(
        env.DATA,
        historyKey(folder, user.grade, month),
        parseHistory,
        () => emptyHistory(month),
        (history) => applyToHistory(history, batch),
      );
    }
    const stored = await updateFile(
      env.DATA,
      progressKey(folder, user.grade),
      parseProgress,
      () => emptyProgress(user.grade, stamp),
      (p) => applyToProgress(p, batch, stamp),
    );
    return json({ progress: stored });
  });
}

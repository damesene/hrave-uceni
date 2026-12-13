/**
 * The account API (accounts plan, Code): logging in and out, the progress at
 * the app start, storing results. Handlers of router.ts, framework-free.
 *
 * The user is only ever the one in the signed cookie, and the grade written
 * is the user's grade from user.json: nothing in a request body names either.
 * Every POST must come from the site itself (`Origin`), against CSRF.
 */
import { applyToHistory, applyToProgress, batchDays } from '../../src/lib/progress/apply.js';
import { BATCH_LIMITS, parseBatch } from '../../src/lib/progress/batch.js';
import {
  GRADE_PATTERN,
  emptyHistory,
  emptyIndex,
  emptyProgress,
  historyIndexKey,
  historyKey,
  isLogin,
  parseHistory,
  parseIndex,
  parseProgress,
  parseUser,
  parseUsers,
  progressKey,
  userKey,
  usersKey,
  type UserFile,
} from '../../src/lib/progress/files.js';
import { error, foreign, guarded, json, readJson, type Context, type Handler } from './http.js';
import { readFile, updateFile, writeFile, type Version } from './store.js';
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

/** Failed logins within `FAILURES_FORGOTTEN_MS` before a wait. */
export const FAILED_LOGINS_BEFORE_WAIT = 5;
/** The wait after that many, from the last attempt: at most this long (a griefer delays a child 30 s at a time). */
export const LOGIN_WAIT_SECONDS = 30;
/** Failures older than this are forgotten. */
export const FAILURES_FORGOTTEN_MS = 15 * 60_000;
/** Batch ids returned after storing results (the app confirms beacons with them). */
export const APPLIED_RETURNED = 50;
const MAX_LOGIN_BYTES = 1024;

/** What the app keeps of the account (no hashes, no counters). */
export interface Profile {
  login: string;
  name: string;
  avatar: string;
  grade: string;
  /** The parent view asks for a PIN (F3): the app shows the PIN pad at once. */
  pin: boolean;
}

const profileOf = (user: UserFile): Profile => ({
  login: user.login,
  name: user.name,
  avatar: user.avatar,
  grade: user.grade,
  pin: user.pin !== null,
});

/** The user of the request's cookie, or null (no cookie, bad signature, ended, older sessionVersion). */
export async function sessionUser(
  request: Request,
  ctx: Context,
): Promise<{ folder: string; user: UserFile; version: Version } | null> {
  const value = cookieValue(request.headers.get('cookie'), SESSION_COOKIE);
  if (!value || !ctx.secrets.sessionKey) return null;
  const session = await readSession(value, ctx.secrets.sessionKey, ctx.now);
  if (!session || !isLogin(session.user)) return null;
  const loaded = await readFile(ctx.store, userKey(session.user), parseUser);
  if (!loaded || loaded.value.sessionVersion !== session.version) return null;
  return { folder: session.user, user: loaded.value, version: loaded.version };
}

/** Failed logins that still count: forgotten 15 minutes after the last attempt. */
export function recentFailures(user: UserFile, now: number): number {
  if (!user.lastAttempt) return 0;
  return now - Date.parse(user.lastAttempt) < FAILURES_FORGOTTEN_MS ? user.failedLogins : 0;
}

export const waitHeaders = (seconds: number) => ({ 'retry-after': String(Math.max(1, seconds)) });

/**
 * `POST /api/login` `{ login, password, remember }`.
 *
 * The attempt is claimed before the password is checked: user.json gets the
 * failure counted and the time with a conditional write, so parallel guesses
 * take turns (a lost race answers 429 without deriving). Success resets the
 * counter. An unknown name gets the same 401 after the same derivation; only
 * a real name can get the 429 (an accepted risk, see the plan).
 */
export const login: Handler = (request, ctx) =>
  guarded(ctx, async () => {
    const { now } = ctx;
    if (foreign(request)) return error(403, 'origin');
    if (!ctx.secrets.sessionKey) {
      ctx.log.error('[api] SESSION_KEY is not set');
      return error(500, 'not-configured');
    }
    const body = await readJson(request, MAX_LOGIN_BYTES);
    if (typeof body !== 'object' || body === null) return error(400, 'bad-request');
    const { login: name, password, remember } = body as Record<string, unknown>;
    if (typeof name !== 'string' || typeof password !== 'string') return error(400, 'bad-request');
    if (password.length === 0 || password.length > 200) return error(400, 'bad-request');
    const loginName = name.trim().toLowerCase();

    const users = isLogin(loginName) ? await readFile(ctx.store, usersKey, parseUsers) : null;
    const entry = users?.value.users[loginName];
    const key = entry?.active ? userKey(entry.folder) : null;
    const loaded = key ? await readFile(ctx.store, key, parseUser) : null;
    if (!entry || !key || !loaded) {
      // As long as a real check, so a name cannot be told from a wrong password.
      await verifyPassword(password, DUMMY_HASH);
      return error(401, 'wrong');
    }
    const user = loaded.value;
    const failures = recentFailures(user, now);
    if (failures >= FAILED_LOGINS_BEFORE_WAIT) {
      const until = Date.parse(user.lastAttempt!) + LOGIN_WAIT_SECONDS * 1000;
      if (until > now) return error(429, 'wait', waitHeaders(Math.ceil((until - now) / 1000)));
    }
    const claimed: UserFile = {
      ...user,
      failedLogins: failures + 1,
      lastAttempt: new Date(now).toISOString(),
    };
    const version = await writeFile(ctx.store, key, claimed, loaded.version);
    if (version === null) return error(429, 'wait', waitHeaders(1));

    if (!(await verifyPassword(password, user.password))) return error(401, 'wrong');

    const reset: UserFile = { ...claimed, failedLogins: 0, lastAttempt: null };
    if ((await writeFile(ctx.store, key, reset, version)) === null) {
      await updateFile(
        ctx.store,
        key,
        parseUser,
        () => reset,
        (u) => ({
          ...u,
          failedLogins: 0,
          lastAttempt: null,
        }),
      );
    }
    const keep = remember !== false;
    const expires = now + (keep ? SESSION_DAYS * 24 : SHORT_SESSION_HOURS) * 3_600_000;
    const cookie = await signSession(
      { user: entry.folder, version: user.sessionVersion, expires },
      ctx.secrets.sessionKey,
    );
    // Only the profile: the progress comes with the next request (GET /api/progress).
    return json({ profile: profileOf(user) }, 200, { 'set-cookie': sessionCookie(cookie, keep) });
  });

/** `POST /api/logout`: the cookie is cleared (other devices stay logged in; bump sessionVersion for those). */
export const logout: Handler = async (request) => {
  if (foreign(request)) return error(403, 'origin');
  return new Response(null, { status: 204, headers: { 'set-cookie': clearedCookie() } });
};

/** `GET /api/progress/:grade`: everything the app needs at its start, in one request. */
export const progress: Handler = (request, ctx, { grade = '' }) =>
  guarded(ctx, async () => {
    const session = await sessionUser(request, ctx);
    if (!session) return error(401, 'logged-out', { 'set-cookie': clearedCookie() });
    if (!GRADE_PATTERN.test(grade)) return error(400, 'bad-request');
    const loaded = await readFile(ctx.store, progressKey(session.folder, grade), parseProgress);
    const value = loaded?.value ?? emptyProgress(grade, new Date(ctx.now).toISOString());
    return json({ profile: profileOf(session.user), progress: value });
  });

/**
 * `POST /api/results`: a batch of games and answers, stored in the user's
 * grade: its days in history/index.json first (written only when a day is
 * new; a day listed without a file is skipped by the scripts, a file never
 * missing from the list), each game in its history day, then progress.json. A batch sent twice is stored once (its id), so the
 * browser may resend after a failure. A batch that is not one answers 422:
 * the browser drops it.
 */
export const results: Handler = (request, ctx) =>
  guarded(ctx, async () => {
    const { now } = ctx;
    if (foreign(request)) return error(403, 'origin');
    const session = await sessionUser(request, ctx);
    if (!session) return error(401, 'logged-out', { 'set-cookie': clearedCookie() });
    const batch = parseBatch(await readJson(request, BATCH_LIMITS.bytes), now);
    if (!batch) return error(422, 'bad-batch');
    const { folder, user } = session;
    const stamp = new Date(now).toISOString();
    const days = batchDays(batch);
    await updateFile(
      ctx.store,
      historyIndexKey(folder, user.grade),
      parseIndex,
      emptyIndex,
      (index) =>
        days.every((d) => index.days.includes(d))
          ? index
          : { ...index, days: [...new Set([...index.days, ...days])].sort() },
    );
    for (const day of days) {
      await updateFile(
        ctx.store,
        historyKey(folder, user.grade, day),
        parseHistory,
        () => emptyHistory(day),
        (history) => applyToHistory(history, batch, stamp),
      );
    }
    const { value: stored } = await updateFile(
      ctx.store,
      progressKey(folder, user.grade),
      parseProgress,
      () => emptyProgress(user.grade, stamp),
      (p) => applyToProgress(p, batch, stamp, { reuse: true }),
    );
    return json({ applied: stored.applied.slice(-APPLIED_RETURNED) });
  });

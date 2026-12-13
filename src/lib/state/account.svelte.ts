/**
 * The optional account (accounts plan, A2 to A8). Logged out, nothing here
 * makes a request: the app plays exactly as without accounts. Logged in:
 *
 * - `startAccount()` (root layout, once per app start) loads the progress in
 *   one request and listens for page hide;
 * - games record through `gameRecorder()` (`recorder.ts`) into the results
 *   queue, which sends in batches (`results-queue.ts`);
 * - only games played in the account's grade are recorded (the API stores
 *   them in that grade);
 * - a stored batch is applied to the cached progress here, with the same
 *   code as the API (`applyToProgress`), so the API answers only batch ids.
 *
 * The session cookie is httpOnly: the app keeps the profile in `appStorage`
 * to know it is logged in, and forgets it when the API says the session
 * ended.
 */
import { applyToProgress, withStoredItems } from '#lib/progress/apply.js';
import {
  emptyProgress,
  parseProgress,
  type ItemProgress,
  type ProgressFile,
} from '#lib/progress/files.js';
import type { ResultsBatch } from '#lib/progress/batch.js';
import { persisted } from './persisted.svelte.js';
import { ResultsQueue, type QueueState, type SendResult } from './results-queue.js';
import { appStorage } from './storage.js';

/** The API's paths (Pages Functions, not app routes). */
export const API = {
  login: '/api/login',
  logout: '/api/logout',
  progress: (grade: string) => `/api/progress/${encodeURIComponent(grade)}`,
  results: '/api/results',
} as const;

export interface Profile {
  login: string;
  name: string;
  avatar: string;
  grade: string;
  /** The parent view asks for a PIN (F3); left out by an older API or cache. */
  pin?: boolean;
}

function parseProfile(raw: string): Profile | null | undefined {
  const value = JSON.parse(raw) as unknown;
  if (value === null) return null;
  if (typeof value !== 'object') return undefined;
  const p = value as Record<string, unknown>;
  const ok = ['login', 'name', 'avatar', 'grade'].every((k) => typeof p[k] === 'string');
  if (p.pin !== undefined && typeof p.pin !== 'boolean') return undefined;
  return ok ? (value as Profile) : undefined;
}

const profile = persisted<Profile | null>('hrave-uceni:account', {
  parse: parseProfile,
  default: null,
});

const progressCache = persisted<ProgressFile | null>('hrave-uceni:account-progress', {
  parse: (raw) => parseProgress(JSON.parse(raw)) ?? undefined,
  default: null,
});

/**
 * The grade of the page being played (claimed by SubjectLayout); recording
 * needs it to be the account's. A claim is an object, so a layout's cleanup
 * clears only its own claim, never the one the next layout made already.
 */
let playClaim: { grade: string } | null = null;
/** What the page shows of the queue: the last send failed, and how much waits. */
let queueState = $state({ failed: false, waiting: 0 });
/** What waits in the queue, for the progress shown (`account.shown`). */
let waiting = $state.raw<Pick<QueueState, 'games' | 'outbox'>>({ games: [], outbox: [] });
const summary = (s: QueueState) => {
  waiting = { games: s.games, outbox: s.outbox };
  return { failed: s.failed, waiting: s.games.length + s.outbox.length };
};

/**
 * The progress as the child sees it: the cached progress (or none yet) with
 * what waits in the queue applied by the same code, so stars and counts
 * follow a game at once, before (and without) any request.
 */
const shown = $derived.by((): ProgressFile | null => {
  const p = profile.value;
  if (!p) return null;
  const cached = progressCache.value;
  const now = new Date().toISOString();
  let progress = cached && cached.grade === p.grade ? cached : emptyProgress(p.grade, now);
  for (const batch of waiting.outbox) progress = applyToProgress(progress, batch, now);
  if (waiting.games.length > 0)
    progress = applyToProgress(progress, { version: 1, id: 'waiting', games: waiting.games }, now);
  return progress;
});

async function postBatch(batch: ResultsBatch): Promise<SendResult> {
  try {
    const res = await fetch(API.results, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(batch),
      credentials: 'same-origin',
    });
    if (res.status === 401) return { status: 'logged-out' };
    // 429 and 5xx: try again later; another 4xx: this batch will never be taken.
    if (res.status === 429 || res.status >= 500) return { status: 'failed' };
    if (!res.ok) return { status: 'rejected' };
    const body = (await res.json()) as { applied?: unknown };
    const applied = Array.isArray(body.applied)
      ? body.applied.filter((id): id is string => typeof id === 'string')
      : [];
    const cached = progressCache.value;
    if (cached && cached.grade === profile.value?.grade)
      progressCache.value = applyToProgress(cached, batch, new Date().toISOString());
    return { status: 'ok', applied };
  } catch {
    return { status: 'failed' };
  }
}

function beacon(batch: ResultsBatch): boolean {
  if (typeof navigator === 'undefined' || !navigator.sendBeacon) return false;
  // text/plain: a CORS-safelisted type, which every browser's sendBeacon takes (the API accepts it).
  const body = new Blob([JSON.stringify(batch)], { type: 'text/plain;charset=UTF-8' });
  return navigator.sendBeacon(API.results, body);
}

export const queue = new ResultsQueue({
  storage: appStorage,
  now: () => Date.now(),
  send: postBatch,
  beacon,
  onchange: (state) => {
    queueState = summary(state);
    if (state.loggedOut) forget();
  },
});

function forget(): void {
  profile.value = null;
  progressCache.value = null;
}

/**
 * The API said the session ended (the parent view's requests): logged out
 * as when a send finds it so; the queue keeps its games for the same login.
 */
export function sessionEnded(): void {
  forget();
}

/**
 * The parent view changed an item or loaded a fresher progress.json: the
 * cached progress follows, so "Můj pokrok" and the cards show it at once.
 */
export function parentChanged(change: {
  items?: Readonly<Record<string, ItemProgress | null>>;
  progress?: ProgressFile;
}): void {
  const p = profile.value;
  if (!p) return;
  if (change.progress && change.progress.grade === p.grade) progressCache.value = change.progress;
  const cached = progressCache.value;
  if (change.items && cached && cached.grade === p.grade)
    progressCache.value = withStoredItems(cached, change.items);
}

export const account = {
  get profile(): Profile | null {
    return profile.value;
  },
  get loggedIn(): boolean {
    return profile.value !== null;
  },
  /** The progress loaded at the start (and after each send). */
  get progress(): ProgressFile | null {
    return progressCache.value;
  },
  /**
   * The progress shown (stars, "Můj pokrok"): the account grade's progress
   * with the games not sent yet; null logged out.
   */
  get shown(): ProgressFile | null {
    return shown;
  },
  /** Results wait and the last send failed: "Ukládá se později". */
  get savingLater(): boolean {
    return queueState.failed && queueState.waiting > 0;
  },
};

/** Games are recorded only logged in and in the account's grade. */
export function canRecord(): boolean {
  const p = profile.value;
  return p !== null && playClaim?.grade === p.grade;
}

/**
 * The pages shown are of `grade` (SubjectLayout, before its children); the
 * returned release ends this claim only if no newer one replaced it.
 */
export function claimPlayGrade(grade: string): () => void {
  const claim = { grade };
  playClaim = claim;
  return () => {
    if (playClaim === claim) playClaim = null;
  };
}

export type LoginResult = 'ok' | 'wrong' | 'wait' | 'offline';

export async function logIn(
  login: string,
  password: string,
  remember: boolean,
): Promise<LoginResult> {
  try {
    const res = await fetch(API.login, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ login, password, remember }),
      credentials: 'same-origin',
    });
    if (res.status === 401 || res.status === 400) return 'wrong';
    if (res.status === 429) return 'wait';
    if (!res.ok) return 'offline';
    const body = (await res.json()) as { profile?: unknown };
    const p = parseProfile(JSON.stringify(body.profile ?? null));
    if (!p) return 'offline';
    queue.useLogin(p.login);
    profile.value = p;
    progressCache.value = null;
    started = true;
    listen();
    // The login answers only the profile; the progress comes in one request after it.
    void loadProgress(p).then(() => {
      if (queue.pending) void queue.send();
    });
    return 'ok';
  } catch {
    return 'offline';
  }
}

/** Sends what waits (one try), then logs out; what could not be sent is dropped with the account. */
export async function logOut(): Promise<void> {
  await queue.send();
  queue.useLogin(null);
  forget();
  try {
    await fetch(API.logout, { method: 'POST', credentials: 'same-origin' });
  } catch {
    // The cookie ends by itself; the app is logged out either way.
  }
}

let started = false;
let listening = false;

/** Page hide sends what waits (sendBeacon). */
function listen(): void {
  queueState = summary(queue.state);
  if (listening) return;
  listening = true;
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') queue.pageHidden();
  });
  window.addEventListener('pagehide', () => queue.pageHidden());
}

/**
 * Once per app start (root layout): logged in, loads the progress (one
 * request) and sends what an earlier visit left; logged out, does nothing.
 */
export function startAccount(): void {
  if (started || typeof window === 'undefined') return;
  started = true;
  const p = profile.value;
  if (!p) return;
  queue.useLogin(p.login);
  listen();
  void loadProgress(p).then(() => {
    if (queue.pending) void queue.send();
  });
}

async function loadProgress(p: Profile): Promise<void> {
  try {
    const res = await fetch(API.progress(p.grade), { credentials: 'same-origin' });
    if (res.status === 401) return forget();
    if (!res.ok) return;
    const body = (await res.json()) as { profile?: unknown; progress?: unknown };
    const fresh = parseProfile(JSON.stringify(body.profile ?? null));
    if (fresh) profile.value = fresh;
    const stored = parseProgress(body.progress);
    if (stored) {
      progressCache.value = stored;
      // Batches sent with sendBeacon that arrived leave the queue.
      queue.acknowledge(stored.applied);
    }
  } catch {
    // Offline: the cached progress stays.
  }
}

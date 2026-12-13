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
import { deviceOffset } from '#lib/economy/days.js';
import { applyEarnings, awardsOf, earnBatch, type GameAward } from '#lib/economy/earn.js';
import { purchase, type PurchaseRequest, type Refusal } from '#lib/economy/purchase.js';
import { PURCHASES } from '#lib/economy/purchases.js';
import { nestStats, purchaseContext } from '#lib/economy/stats.js';
import { emptyWallet, parseWallet, type WalletFile } from '#lib/economy/wallet.js';
import type { NestStats } from '#lib/nest/catalogue.js';
import { applyToProgress, withStoredItems } from '#lib/progress/apply.js';
import {
  emptyProgress,
  parseProgress,
  type ItemProgress,
  type ProgressFile,
} from '#lib/progress/files.js';
import { randomId, type Arrangement, type ResultsBatch } from '#lib/progress/batch.js';
import { persisted } from './persisted.svelte.js';
import { ResultsQueue, type QueueState, type SendResult } from './results-queue.js';
import { appStorage } from './storage.js';

/** The API's paths (Pages Functions, not app routes). */
export const API = {
  login: '/api/login',
  logout: '/api/logout',
  progress: (grade: string) => `/api/progress/${encodeURIComponent(grade)}`,
  results: '/api/results',
  shop: '/api/shop',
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

/** The wallet (acorns and the nest, F6) as the API last answered it. */
const walletCache = persisted<WalletFile | null>('hrave-uceni:account-wallet', {
  parse: (raw) => parseWallet(JSON.parse(raw)) ?? undefined,
  default: null,
});

/** Purchases sent and not answered yet: shown at once, then the API's answer. */
let buying = $state.raw<PurchaseRequest[]>([]);

/**
 * The grade of the page being played (claimed by SubjectLayout); recording
 * needs it to be the account's. A claim is an object, so a layout's cleanup
 * clears only its own claim, never the one the next layout made already.
 */
let playClaim: { grade: string } | null = null;
/** What the page shows of the queue: the last send failed, and how much waits. */
let queueState = $state({ failed: false, waiting: 0 });
/** What waits in the queue, for the progress shown (`account.shown`). */
let waiting = $state.raw<Pick<QueueState, 'games' | 'outbox' | 'arrange' | 'changes'>>({
  games: [],
  outbox: [],
});
const summary = (s: QueueState) => {
  waiting = { games: s.games, outbox: s.outbox, arrange: s.arrange, changes: s.changes };
  return { failed: s.failed, waiting: s.games.length + s.outbox.length };
};

/**
 * The progress and the wallet as the child sees them: the cached ones (or
 * none yet) with what waits in the queue applied by the same code as the API
 * (`earnBatch`, `applyEarnings`: the acorns of games not sent yet, an
 * arrangement of the nest) and the purchases on their way, so stars, counts
 * and acorns follow at once, before (and without) any request.
 */
const shownAll = $derived.by(
  (): { progress: ProgressFile; wallet: WalletFile; awards: Record<string, GameAward> } | null => {
    const p = profile.value;
    if (!p) return null;
    const cached = progressCache.value;
    const at = Date.now();
    const now = new Date(at).toISOString();
    let progress = cached && cached.grade === p.grade ? cached : emptyProgress(p.grade, now);
    let wallet = walletCache.value ?? emptyWallet(now);
    const awards: Record<string, GameAward> = {};
    const apply = (batch: ResultsBatch) => {
      // Paid already (a beacon that arrived): only the progress may lack it.
      if (wallet.applied.includes(batch.id)) {
        progress = applyToProgress(progress, batch, now);
        return;
      }
      const earned = earnBatch({
        wallet,
        progress,
        batch,
        now: at,
        login: p.login,
        grade: p.grade,
      });
      progress = earned.progress;
      wallet = applyEarnings(wallet, earned.entries, batch.id, now, batch.nest);
      for (const [game, award] of awardsOf(earned.entries)) awards[game] = award;
    };
    for (const batch of waiting.outbox) apply(batch);
    if (waiting.games.length > 0 || waiting.arrange || waiting.changes?.length)
      apply({
        version: 1,
        id: 'waiting',
        games: waiting.games,
        ...(waiting.arrange ? { nest: waiting.arrange } : {}),
        ...(waiting.changes?.length ? { changes: waiting.changes } : {}),
      });
    for (const request of buying) {
      const done = purchase(
        PURCHASES,
        wallet,
        request,
        purchaseContext(Date.now(), request.tz, p.grade, progress, wallet),
      );
      if (done.ok) wallet = done.wallet;
    }
    return { progress, wallet, awards };
  },
);
const shown = $derived(shownAll?.progress ?? null);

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
    const body = (await res.json()) as { applied?: unknown; wallet?: unknown };
    const applied = Array.isArray(body.applied)
      ? body.applied.filter((id): id is string => typeof id === 'string')
      : [];
    const cached = progressCache.value;
    if (cached && cached.grade === profile.value?.grade)
      progressCache.value = applyToProgress(cached, batch, new Date().toISOString());
    // The wallet as stored, this batch's acorns in it.
    const wallet = parseWallet(body.wallet);
    if (wallet) walletCache.value = wallet;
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
  walletCache.value = null;
  lastAward = null;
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
  /**
   * The wallet shown (F6): acorns and the nest as stored, with the games not
   * sent yet, an arrangement on its way and purchases being made; null
   * logged out.
   */
  get wallet(): WalletFile | null {
    return shownAll?.wallet ?? null;
  },
  /**
   * The wallet came from the API on this device at least once (the app
   * start's request): until then `wallet` is empty, not the child's.
   */
  get walletLoaded(): boolean {
    return walletCache.value !== null;
  },
  /** What unlocks things in the shop now (known words and facts, stickers, games). */
  get stats(): NestStats | null {
    const all = shownAll;
    return all ? nestStats(all.progress, all.wallet, Date.now()) : null;
  },
  /** The acorns of the game finished last (the done screen), or null. */
  get lastAward(): (GameAward & { at: number }) | null {
    return lastAward;
  },
};

/** The last game's acorns, noted when it finished (`gameRecorder`). */
let lastAward = $state.raw<(GameAward & { at: number }) | null>(null);

/**
 * A game finished: its acorns, as counted for what waits, are kept for the
 * done screen; null (a game not recorded) clears the last one.
 */
export function noteAward(gameId: string | null): void {
  const award = gameId ? shownAll?.awards[gameId] : undefined;
  lastAward = award ? { ...award, challenges: [...award.challenges], at: Date.now() } : null;
}

/** The nest was arranged (free): shown at once, sent with the next batch (A2). */
export function arrangeNest(nest: Arrangement): void {
  if (!profile.value) return;
  queue.arrange(nest);
}

/**
 * A free change of the garden (F6b: moving, pulling out, picking, giving
 * fruit): shown at once (`account.wallet`), sent with the next batch (A2).
 */
export function changeGarden(kind: string, args: Record<string, unknown>): void {
  if (!profile.value) return;
  queue.change({ kind, args });
}

export type ShopResult = { ok: true } | ({ ok: false } & Refusal) | { ok: false; reason: 'later' };

/**
 * One purchase (F6): checked here with the same pipeline as the API and
 * shown at once, then one request (`POST /api/shop`); the wallet becomes
 * what the API answers. Games waiting to be sent go first (their acorns must
 * be on the server to be spent; that send would happen anyway). Offline or a
 * refusal the API sees and the app did not: nothing is bought, `later`.
 */
export async function buy(kind: string, args: Record<string, unknown>): Promise<ShopResult> {
  if (!profile.value) return { ok: false, reason: 'later' };
  if (queue.pending) await queue.send();
  const all = shownAll;
  const grade = profile.value?.grade;
  if (!all || !grade) return { ok: false, reason: 'later' };
  const request: PurchaseRequest = { id: randomId(), kind, tz: deviceOffset(), args };
  const local = purchase(
    PURCHASES,
    all.wallet,
    request,
    purchaseContext(Date.now(), request.tz, grade, all.progress, all.wallet),
  );
  if (!local.ok) return local;
  buying = [...buying, request];
  try {
    const res = await fetch(API.shop, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ id: request.id, kind, tz: request.tz, ...args }),
      credentials: 'same-origin',
    });
    if (res.status === 401) {
      forget();
      return { ok: false, reason: 'later' };
    }
    if (!res.ok && res.status !== 409) return { ok: false, reason: 'later' };
    const body = (await res.json()) as { wallet?: unknown };
    const wallet = parseWallet(body.wallet);
    if (wallet) walletCache.value = wallet;
    return res.ok ? { ok: true } : { ok: false, reason: 'later' };
  } catch {
    return { ok: false, reason: 'later' };
  } finally {
    buying = buying.filter((r) => r !== request);
  }
}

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
    walletCache.value = null;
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
    const body = (await res.json()) as { profile?: unknown; progress?: unknown; wallet?: unknown };
    const fresh = parseProfile(JSON.stringify(body.profile ?? null));
    if (fresh) profile.value = fresh;
    const wallet = parseWallet(body.wallet);
    if (wallet) walletCache.value = wallet;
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

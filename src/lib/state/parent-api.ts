/**
 * The parent view's requests (accounts plan, A5, A19, F3): only on the
 * parent page, on demand. Opening it costs the unlock (the PIN, or the "Pro
 * rodiče" step) and the current month with progress.json, plus the month
 * before when the last 30 days reach into it; "Starší" one month each; a
 * change of the selected items one request. The child's pages never call any of these.
 *
 * The parent token lives in memory only: leaving the parent view (or a
 * reload) forgets it, so the next visit asks again. It is sent in a custom
 * header, which no other site can send.
 */
import { parseHistory, parseProgress } from '#lib/progress/files.js';
import type {
  HistoryFile,
  ItemProgress,
  ParentAction,
  ParentActionKind,
  ProgressFile,
} from '#lib/progress/files.js';
import { decodeBundle } from '#lib/progress/bundle.js';
import type { ItemKey } from '#lib/progress/items.js';
import { parentChanged, sessionEnded } from './account.svelte.js';
import { apiFetch } from './api-transport.js';

export const PARENT_API = {
  unlock: '/api/parent/unlock',
  month: (grade: string, month: string, withProgress: boolean) =>
    `/api/parent/${encodeURIComponent(grade)}?month=${month}${withProgress ? '&progress=1' : ''}`,
  items: (grade: string) => `/api/parent/${encodeURIComponent(grade)}/items`,
} as const;

const TOKEN_HEADER = 'x-parent-token';

let token: { value: string; expires: number } | null = null;

/** Whether the parent view is open (a token that has not ended). */
export function parentUnlocked(now = Date.now()): boolean {
  return token !== null && token.expires > now;
}

/** Leaving the parent view: the token is forgotten. */
export function lockParent(): void {
  token = null;
}

/** `pin`: a PIN is needed (none given); `wrong`: not the PIN; `wait`: too many tries. */
export type UnlockResult = 'ok' | 'pin' | 'wrong' | 'wait' | 'offline' | 'logged-out';

export async function unlockParent(pin?: string): Promise<UnlockResult> {
  try {
    const res = await apiFetch(PARENT_API.unlock, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(pin === undefined ? {} : { pin }),
      credentials: 'same-origin',
    });
    if (res.status === 401) {
      sessionEnded();
      return 'logged-out';
    }
    if (res.status === 429) return 'wait';
    if (res.status === 403) {
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      return body.error === 'pin' ? 'pin' : 'wrong';
    }
    if (!res.ok) return 'offline';
    const body = (await res.json()) as { token?: unknown; expires?: unknown };
    if (typeof body.token !== 'string' || typeof body.expires !== 'string') return 'offline';
    token = { value: body.token, expires: Date.parse(body.expires) };
    return 'ok';
  } catch {
    return 'offline';
  }
}

export interface ParentMonth {
  month: string;
  /** Every day played in the grade (UTC days, as the history files). */
  days: string[];
  /** The month's history days that could be read. */
  histories: HistoryFile[];
  /** Days whose file is broken (a hand edit): shown as such, the rest is not affected. */
  broken: string[];
  /** progress.json, when asked for. */
  progress: ProgressFile | null;
}

/** `locked`: the token ended (ask again). */
export type ParentFailure = 'locked' | 'offline' | 'logged-out';

async function send(url: string, init: RequestInit = {}): Promise<Response | ParentFailure> {
  if (!token || !parentUnlocked()) return 'locked';
  try {
    const res = await apiFetch(url, {
      ...init,
      headers: { ...init.headers, [TOKEN_HEADER]: token.value },
      credentials: 'same-origin',
    });
    if (res.status === 401) {
      sessionEnded();
      return 'logged-out';
    }
    if (res.status === 403) {
      token = null;
      return 'locked';
    }
    return res.ok ? res : 'offline';
  } catch {
    return 'offline';
  }
}

function parseJson<T>(text: string | undefined, parse: (v: unknown) => T | null): T | null {
  if (text === undefined) return null;
  try {
    return parse(JSON.parse(text));
  } catch {
    return null;
  }
}

/** One month of history (and progress.json with `withProgress`), one request. */
export async function loadParentMonth(
  grade: string,
  month: string,
  withProgress: boolean,
): Promise<ParentMonth | ParentFailure> {
  const res = await send(PARENT_API.month(grade, month, withProgress));
  if (typeof res === 'string') return res;
  const bundle = decodeBundle(new Uint8Array(await res.arrayBuffer()));
  if (!bundle) return 'offline';
  const histories: HistoryFile[] = [];
  const broken: string[] = [];
  for (const [name, text] of bundle.parts) {
    if (name === 'progress') continue;
    const history = parseJson(text, parseHistory);
    if (history) histories.push(history);
    else broken.push(name);
  }
  const progress = parseJson(bundle.parts.get('progress'), parseProgress);
  if (progress) parentChanged({ progress });
  return { month: bundle.header.month, days: bundle.header.days, histories, broken, progress };
}

/** Items one change may name (the API's `MAX_CHANGE_ITEMS`). */
export const MAX_CHANGE_ITEMS = 100;

export type StoredItems = Record<ItemKey, ItemProgress | null>;

/**
 * Marks items known or resets them (one request for up to 100); answers
 * each item as the API stored it (null: not there), and "Můj pokrok" takes
 * the same. A broken answer counts as offline: nothing is shown as changed.
 */
export async function changeItems(
  grade: string,
  items: readonly ItemKey[],
  action: ParentActionKind,
): Promise<{ actions: ParentAction[]; items: StoredItems } | ParentFailure> {
  const res = await send(PARENT_API.items(grade), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ items, action }),
  });
  if (typeof res === 'string') return res;
  let body: { actions: ParentAction[]; items: StoredItems };
  try {
    body = (await res.json()) as { actions: ParentAction[]; items: StoredItems };
  } catch {
    return 'offline';
  }
  if (typeof body?.items !== 'object' || body.items === null) return 'offline';
  parentChanged({ items: body.items });
  return body;
}

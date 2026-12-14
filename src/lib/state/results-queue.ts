/**
 * The results queue (accounts plan, A2, A7): what a logged-in child played,
 * kept in `appStorage` until the API has it. It sends
 *
 * - at the end of a game, at most every 2 minutes (`SEND_EVERY_MS`), never
 *   during a game;
 * - on page hide, with `sendBeacon`;
 * - at the app start, when something is left over.
 *
 * Each send is one batch with an id, kept in the outbox until the API
 * answers, so a batch sent again (after a lost answer) is stored once. A
 * beacon gets no answer: its batch stays in the outbox, marked, until the
 * API's progress lists its id (`applied`, from the next send or the next app
 * start), and only then is it dropped; a beacon lost offline is sent again. A
 * failed send (offline, 429, 5xx) keeps everything and shows "Ukládá se
 * později"; a batch the API refuses as malformed (another 4xx) is dropped
 * with a console warning, so it never blocks the queue. The game never
 * waits. Pure apart from its injected dependencies, so tests drive the clock.
 *
 * Two tabs share the stored queue: every change reads the stored state
 * again and writes it back at once (synchronously), so neither tab writes
 * over what the other added; a batch both send is stored once (its id).
 */
import {
  BATCH_LIMITS,
  givenAnswer,
  randomId,
  type BatchAnswer,
  type BatchGame,
  type BatchResult,
  type Arrangement,
  type GameId,
  type ResultsBatch,
} from '#lib/progress/batch.js';
import type { ItemKey } from '#lib/progress/items.js';
import { MAX_CHANGES, type Change } from '#lib/economy/changes.js';
import type { KeyValueStorage } from './storage.js';

export const QUEUE_KEY = 'hrave-uceni:results-queue';
export const SEND_EVERY_MS = 2 * 60_000;
/** A batch is cut before its JSON passes this (the API takes 64 KiB). */
const BATCH_BYTES = 48 * 1024;

/** `failed`: try again later; `rejected`: the API will never take this batch. */
export type SendStatus = 'ok' | 'logged-out' | 'failed' | 'rejected';

export interface SendResult {
  status: SendStatus;
  /** Batch ids the API has stored (progress.json `applied`), when it answered. */
  applied?: readonly string[];
}

/** A batch waiting for the API; `beaconed` once sent with sendBeacon (no answer known). */
export interface OutboxBatch extends ResultsBatch {
  beaconed?: boolean;
}

export interface QueueDeps {
  storage: KeyValueStorage;
  now: () => number;
  /** POST /api/results. */
  send: (batch: ResultsBatch) => Promise<SendResult>;
  /** navigator.sendBeacon; false when the browser would not take it. */
  beacon: (batch: ResultsBatch) => boolean;
  /** Called after every change (the "Ukládá se později" line, logging out). */
  onchange?: (state: QueueState) => void;
}

/** A game being recorded: the same id for every answer of one play. */
export interface Run {
  id: string;
  game: GameId;
  /** The grade of the page it is played on. */
  grade: string;
  variant?: string;
  started: string;
  /** The device's offset from UTC (minutes east) when it started: the child's local day (F6). */
  tz?: number;
  /** The mixed watering round it is a part of (`BatchGame.round`). */
  round?: string;
}

export interface QueueState {
  /** The login the data belongs to. */
  login: string | null;
  /** Games with answers not yet in a batch. */
  games: BatchGame[];
  /** Batches made, waiting for the API. */
  outbox: OutboxBatch[];
  /** When a send last succeeded (ms), for the 2 minutes. */
  lastSent: number;
  /** The last send failed: "Ukládá se později". */
  failed: boolean;
  /** The API said the session is gone. */
  loggedOut: boolean;
  /**
   * The nest's arrangement changed (what the owl wears, F6): it rides with
   * the next batch, or alone in one, never a request of its own.
   */
  arrange?: Arrangement;
  /**
   * Free changes of the garden (F6b), in the order made: they ride with the
   * next batch like the arrangement, never a request of their own.
   */
  changes?: Change[];
}

const emptyState = (login: string | null): QueueState => ({
  login,
  games: [],
  outbox: [],
  lastSent: 0,
  failed: false,
  loggedOut: false,
});

function parseState(raw: string | null): QueueState | null {
  if (raw === null) return null;
  try {
    const value = JSON.parse(raw) as QueueState;
    if (!Array.isArray(value.games) || !Array.isArray(value.outbox)) return null;
    if (typeof value.lastSent !== 'number') return null;
    return { ...emptyState(value.login ?? null), ...value };
  } catch {
    return null;
  }
}

export class ResultsQueue {
  #deps: QueueDeps;
  #sending: Promise<void> | null = null;
  /** The stored text last parsed and its state: parsed again only when the text changed (another tab). */
  #cache: { raw: string | null; state: QueueState } | null = null;

  constructor(deps: QueueDeps) {
    this.#deps = deps;
  }

  /** A copy of the state, for reading. */
  get state(): QueueState {
    return structuredClone(this.#current());
  }

  /**
   * The stored state, read again (another tab may have written): methods
   * change it and `#save` it before anything else runs.
   */
  #current(): QueueState {
    const raw = this.#deps.storage.get(QUEUE_KEY);
    if (this.#cache?.raw !== raw || this.#cache === null) {
      this.#cache = { raw, state: parseState(raw) ?? emptyState(null) };
    }
    return this.#cache.state;
  }

  #save(state: QueueState): void {
    const raw = JSON.stringify(state);
    this.#deps.storage.set(QUEUE_KEY, raw);
    this.#cache = { raw: this.#deps.storage.get(QUEUE_KEY), state };
    this.#deps.onchange?.(state);
  }

  /** Something waits to be sent. */
  get pending(): boolean {
    const s = this.#current();
    return s.games.length > 0 || s.outbox.length > 0 || !!s.arrange || !!s.changes?.length;
  }

  /** The nest was arranged: the latest arrangement goes with the next send (F6). */
  arrange(nest: Arrangement): void {
    const s = this.#current();
    s.arrange = nest;
    this.#save(s);
  }

  /** A free change of the garden (F6b): it goes with the next send, after the games. */
  change(change: Change): void {
    const s = this.#current();
    s.changes = [...(s.changes ?? []), change];
    this.#save(s);
  }

  /**
   * Belongs to `login` from now on; what another login left is dropped. The
   * same login again (logged in after the session ended) sends what waits.
   */
  useLogin(login: string | null): void {
    const s = this.#current();
    if (s.login !== login) return this.#save(emptyState(login));
    if (s.loggedOut) this.#save({ ...s, loggedOut: false });
  }

  clear(): void {
    this.#save(emptyState(this.#current().login));
  }

  /** The API has these batches: they leave the outbox (a beacon that arrived). */
  acknowledge(applied: readonly string[]): void {
    const s = this.#current();
    const kept = s.outbox.filter((b) => !applied.includes(b.id));
    if (kept.length === s.outbox.length) return;
    s.outbox = kept;
    if (!kept.length && !s.games.length) s.failed = false;
    this.#save(s);
  }

  #game(state: QueueState, run: Run): BatchGame {
    let game = state.games.find((g) => g.id === run.id);
    if (!game) {
      game = { ...run, finished: false, answers: [], practised: [] };
      if (run.variant === undefined) delete game.variant;
      state.games.push(game);
    }
    return game;
  }

  /** `given`: what the child answered, kept only for a wrong answer (the parent's history). */
  answer(run: Run, item: ItemKey, right: boolean, given?: string | number): void {
    const s = this.#current();
    const answer: BatchAnswer = { item, right, at: new Date(this.#deps.now()).toISOString() };
    const g = right ? undefined : givenAnswer(given);
    if (g !== undefined) answer.g = g;
    const game = this.#game(s, run);
    if (game.answers.length < BATCH_LIMITS.answersPerGame) game.answers.push(answer);
    this.#save(s);
  }

  practise(run: Run, item: ItemKey): void {
    const s = this.#current();
    const game = this.#game(s, run);
    if (game.practised.length < BATCH_LIMITS.practisedPerGame) game.practised.push(item);
    this.#save(s);
  }

  finish(run: Run, result: BatchResult | null, seconds: number): void {
    const s = this.#current();
    const game = this.#game(s, run);
    game.finished = true;
    if (result) game.result = result;
    game.seconds = Math.max(0, Math.min(BATCH_LIMITS.seconds, Math.round(seconds)));
    this.#save(s);
  }

  /** The games so far into batches in the outbox, each inside the API's limits. */
  #seal(s: QueueState): void {
    const made = s.outbox.length;
    let games: BatchGame[] = [];
    let answers = 0;
    let bytes = 0;
    const flush = () => {
      if (games.length) s.outbox.push({ version: 1, id: randomId(), games });
      games = [];
      answers = 0;
      bytes = 0;
    };
    for (const game of s.games) {
      const size = JSON.stringify(game).length + 1;
      if (
        games.length > 0 &&
        (games.length + 1 > BATCH_LIMITS.games ||
          bytes + size > BATCH_BYTES ||
          answers + game.answers.length > BATCH_LIMITS.answers)
      )
        flush();
      games.push(game);
      answers += game.answers.length;
      bytes += size;
    }
    flush();
    s.games = [];
    // The arrangement and the free changes with the last batch made now, or alone.
    if (s.arrange || s.changes?.length) {
      let last = s.outbox.length > made ? s.outbox.at(-1)! : null;
      if (!last) {
        last = { version: 1, id: randomId(), games: [] };
        s.outbox.push(last);
      }
      if (s.arrange) last.nest = s.arrange;
      const changes = s.changes ?? [];
      if (changes.length) last.changes = changes.slice(0, MAX_CHANGES);
      for (let i = MAX_CHANGES; i < changes.length; i += MAX_CHANGES)
        s.outbox.push({
          version: 1,
          id: randomId(),
          games: [],
          changes: changes.slice(i, i + MAX_CHANGES),
        });
      delete s.arrange;
      delete s.changes;
    }
  }

  /** A game ended: sends when the last send was 2 minutes ago or more. */
  gameEnded(): Promise<void> {
    if (this.#deps.now() - this.#current().lastSent < SEND_EVERY_MS) return Promise.resolve();
    return this.send();
  }

  /** Sends everything now (app start, a game end after 2 minutes, logging out). */
  send(): Promise<void> {
    this.#sending ??= this.#send().finally(() => (this.#sending = null));
    return this.#sending;
  }

  async #send(): Promise<void> {
    const s = this.#current();
    if (s.loggedOut || (!s.games.length && !s.outbox.length && !s.arrange && !s.changes?.length))
      return;
    this.#seal(s);
    this.#save(s);
    // Beaconed batches last: the answer to a new one may show they arrived.
    const order = [...s.outbox.filter((b) => !b.beaconed), ...s.outbox.filter((b) => b.beaconed)];
    for (const entry of order) {
      if (!this.#current().outbox.some((b) => b.id === entry.id)) continue;
      const batch: ResultsBatch = { version: 1, id: entry.id, games: entry.games };
      if (entry.nest) batch.nest = entry.nest;
      if (entry.changes) batch.changes = entry.changes;
      const { status, applied } = await this.#deps
        .send(batch)
        .catch((): SendResult => ({ status: 'failed' }));
      if (status === 'ok' || status === 'rejected') {
        if (status === 'rejected')
          console.warn(`[results] the API refused batch ${batch.id}; it is dropped`, batch);
        const now = this.#current();
        now.outbox = now.outbox.filter((b) => b.id !== batch.id && !applied?.includes(b.id));
        if (status === 'ok') now.lastSent = this.#deps.now();
        if (status === 'ok' || !now.outbox.length) now.failed = false;
        this.#save(now);
        continue;
      }
      const now = this.#current();
      if (status === 'logged-out') now.loggedOut = true;
      else now.failed = true;
      this.#save(now);
      return;
    }
  }

  /**
   * The page is hidden (another app, a closed tab): what was not beaconed yet
   * goes with sendBeacon, and stays in the outbox until the API confirms it.
   */
  pageHidden(): void {
    const s = this.#current();
    if (
      s.loggedOut ||
      this.#sending ||
      (!s.games.length && !s.arrange && !s.changes?.length && s.outbox.every((b) => b.beaconed))
    )
      return;
    this.#seal(s);
    for (const batch of s.outbox.filter((b) => !b.beaconed))
      if (this.#deps.beacon(batch)) batch.beaconed = true;
    this.#save(s);
  }
}

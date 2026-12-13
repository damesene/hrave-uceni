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
 * failed send keeps everything and shows "Ukládá se později"; the game never
 * waits. Pure apart from its injected dependencies, so tests drive the clock.
 */
import {
  BATCH_LIMITS,
  randomId,
  type BatchAnswer,
  type BatchGame,
  type BatchResult,
  type GameId,
  type ResultsBatch,
} from '#lib/progress/batch.js';
import type { ItemKey } from '#lib/progress/items.js';
import type { KeyValueStorage } from './storage.js';

export const QUEUE_KEY = 'hrave-uceni:results-queue';
export const SEND_EVERY_MS = 2 * 60_000;
/** A batch is cut before its JSON passes this (the API takes 64 KiB). */
const BATCH_BYTES = 48 * 1024;

export type SendStatus = 'ok' | 'logged-out' | 'failed';

export interface QueueDeps {
  storage: KeyValueStorage;
  now: () => number;
  /** POST /api/results. */
  send: (batch: ResultsBatch) => Promise<SendStatus>;
  /** navigator.sendBeacon; false when the browser would not take it. */
  beacon: (batch: ResultsBatch) => boolean;
  /** Called after every change (the "Ukládá se později" line, logging out). */
  onchange?: (state: QueueState) => void;
}

/** A game being recorded: the same id for every answer of one play. */
export interface Run {
  id: string;
  game: GameId;
  variant?: string;
  started: string;
}

export interface QueueState {
  /** The login the data belongs to. */
  login: string | null;
  /** Games with answers not yet in a batch. */
  games: BatchGame[];
  /** Batches made, waiting for the API. */
  outbox: ResultsBatch[];
  /** When a send last succeeded (ms), for the 2 minutes. */
  lastSent: number;
  /** The last send failed: "Ukládá se později". */
  failed: boolean;
  /** The API said the session is gone. */
  loggedOut: boolean;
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
  /** The stored state, parsed once. */
  #cache: QueueState | null = null;

  constructor(deps: QueueDeps) {
    this.#deps = deps;
  }

  /** A copy of the state: change it and `#save` it. */
  get state(): QueueState {
    this.#cache ??= parseState(this.#deps.storage.get(QUEUE_KEY)) ?? emptyState(null);
    return structuredClone(this.#cache);
  }

  #save(state: QueueState): void {
    this.#cache = structuredClone(state);
    this.#deps.storage.set(QUEUE_KEY, JSON.stringify(state));
    this.#deps.onchange?.(state);
  }

  /** Something waits to be sent. */
  get pending(): boolean {
    const s = this.state;
    return s.games.length > 0 || s.outbox.length > 0;
  }

  /** Belongs to `login` from now on; what another login left is dropped. */
  useLogin(login: string | null): void {
    const s = this.state;
    if (s.login === login) return;
    this.#save(emptyState(login));
  }

  clear(): void {
    this.#save(emptyState(this.state.login));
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

  answer(run: Run, item: ItemKey, right: boolean): void {
    const s = this.state;
    const answer: BatchAnswer = { item, right, at: new Date(this.#deps.now()).toISOString() };
    const game = this.#game(s, run);
    if (game.answers.length < BATCH_LIMITS.answersPerGame) game.answers.push(answer);
    this.#save(s);
  }

  practise(run: Run, item: ItemKey): void {
    const s = this.state;
    const game = this.#game(s, run);
    if (game.practised.length < BATCH_LIMITS.practisedPerGame) game.practised.push(item);
    this.#save(s);
  }

  finish(run: Run, result: BatchResult | null, seconds: number): void {
    const s = this.state;
    const game = this.#game(s, run);
    game.finished = true;
    if (result) game.result = result;
    game.seconds = Math.max(0, Math.min(BATCH_LIMITS.seconds, Math.round(seconds)));
    this.#save(s);
  }

  /** The games so far into batches in the outbox. */
  #seal(s: QueueState): void {
    let games: BatchGame[] = [];
    const flush = () => {
      if (games.length) s.outbox.push({ version: 1, id: randomId(), games });
      games = [];
    };
    for (const game of s.games) {
      const next = [...games, game];
      if (
        games.length > 0 &&
        (next.length > BATCH_LIMITS.games || JSON.stringify(next).length > BATCH_BYTES)
      )
        flush();
      games.push(game);
    }
    flush();
    s.games = [];
  }

  /** A game ended: sends when the last send was 2 minutes ago or more. */
  gameEnded(): Promise<void> {
    if (this.#deps.now() - this.state.lastSent < SEND_EVERY_MS) return Promise.resolve();
    return this.send();
  }

  /** Sends everything now (app start, a game end after 2 minutes, logging out). */
  send(): Promise<void> {
    this.#sending ??= this.#send().finally(() => (this.#sending = null));
    return this.#sending;
  }

  async #send(): Promise<void> {
    const s = this.state;
    if (s.loggedOut || (!s.games.length && !s.outbox.length)) return;
    this.#seal(s);
    this.#save(s);
    for (const batch of [...s.outbox]) {
      const status = await this.#deps.send(batch).catch((): SendStatus => 'failed');
      const now = this.state;
      if (status === 'ok') {
        now.outbox = now.outbox.filter((b) => b.id !== batch.id);
        now.lastSent = this.#deps.now();
        now.failed = false;
        this.#save(now);
        continue;
      }
      if (status === 'logged-out') now.loggedOut = true;
      else now.failed = true;
      this.#save(now);
      return;
    }
  }

  /** The page is hidden (another app, a closed tab): everything goes with sendBeacon. */
  pageHidden(): void {
    const s = this.state;
    if (s.loggedOut || this.#sending || (!s.games.length && !s.outbox.length)) return;
    this.#seal(s);
    const kept = s.outbox.filter((batch) => !this.#deps.beacon(batch));
    if (kept.length < s.outbox.length) s.lastSent = this.#deps.now();
    s.outbox = kept;
    this.#save(s);
  }
}

import { untrack } from 'svelte';
import { appStorage, type KeyValueStorage } from './storage.js';

export interface PersistedOptions<T> {
  /** Turns the stored text into a value; `undefined` means invalid (the default is used). */
  parse: (raw: string) => T | undefined;
  /** Defaults to `String` for primitives and `JSON.stringify` for objects. */
  serialize?: (value: T) => string;
  default: T;
  storage?: KeyValueStorage;
}

const UNREAD = Symbol('unread');

/**
 * A value kept in storage and readable reactively (`.value` in templates,
 * `$derived` and `$effect`).
 *
 * The stored value is read on first access, not on import, so migrations in
 * `hooks.client.ts` always run first. Values are replaced, never mutated: assign
 * a new array or object to `.value`.
 *
 * Create exactly one instance per key (a module constant or a cache): two
 * instances of the same key do not see each other's writes.
 */
export class Persisted<T> {
  readonly key: string;
  #options: PersistedOptions<T>;
  #storage: KeyValueStorage;
  // A plain field holds the value, so reading it lazily inside a template or
  // $derived never writes to $state; the counter carries the reactivity.
  #value: T | typeof UNREAD = UNREAD;
  #version = $state(0);

  constructor(key: string, options: PersistedOptions<T>) {
    this.key = key;
    this.#options = options;
    this.#storage = options.storage ?? appStorage;
  }

  get value(): T {
    void this.#version;
    if (this.#value === UNREAD) this.#value = this.#read();
    return this.#value;
  }

  set value(value: T) {
    const same = this.#value !== UNREAD && Object.is(this.#value, value);
    this.#value = value;
    // Always written: an explicit choice equal to today's default must survive a later default change.
    this.#storage.set(this.key, this.#serialize(value));
    if (!same) this.#bump();
  }

  /** Forgets the stored value and returns to the default. */
  reset(): void {
    this.#value = this.#options.default;
    this.#storage.remove(this.key);
    this.#bump();
  }

  // `++` reads the counter; untracked, so assigning `.value` inside an $effect
  // does not make that effect depend on (and re-run after) its own write.
  #bump(): void {
    untrack(() => this.#version++);
  }

  #read(): T {
    const raw = this.#storage.get(this.key);
    if (raw === null) return this.#options.default;
    try {
      return this.#options.parse(raw) ?? this.#options.default;
    } catch {
      return this.#options.default;
    }
  }

  #serialize(value: T): string {
    if (this.#options.serialize) return this.#options.serialize(value);
    return typeof value === 'object' ? JSON.stringify(value) : String(value);
  }
}

export function persisted<T>(key: string, options: PersistedOptions<T>): Persisted<T> {
  return new Persisted(key, options);
}

/** Parser for one of a fixed set of strings. */
export function oneOf<const T extends string>(...values: T[]): (raw: string) => T | undefined {
  return (raw) => ((values as string[]).includes(raw) ? (raw as T) : undefined);
}

/** Parser for an integer within limits (out-of-range values are clamped). */
export function integerIn(min: number, max: number): (raw: string) => number | undefined {
  return (raw) => {
    if (!/^-?\d+$/.test(raw.trim())) return undefined;
    return Math.min(max, Math.max(min, Number(raw)));
  };
}

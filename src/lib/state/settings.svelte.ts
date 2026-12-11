import { untrack } from 'svelte';
import { SUBJECT_SETTINGS } from '#lib/curriculum/settings.js';
import type {
  SettingDef,
  SettingDefs,
  SettingValue,
  SettingValues,
  SubjectId,
  SubjectSettingsDef,
  WidenedDefs,
} from '#lib/curriculum/types.js';
import { integerIn, persisted, type Persisted } from './persisted.svelte.js';
import { appStorage, KEY_PREFIX, type KeyValueStorage } from './storage.js';

function parserFor(def: SettingDef): (raw: string) => string | number | boolean | undefined {
  switch (def.kind) {
    case 'number':
      return integerIn(def.min, def.max);
    case 'boolean':
      return (raw) => (raw === 'true' ? true : raw === 'false' ? false : undefined);
    case 'enum':
      return (raw) => def.options.find((o) => String(o) === raw);
  }
}

/** Makes a value valid for its definition: numbers rounded and clamped, unknown options → default. */
export function coerce<D extends SettingDef>(def: D, value: unknown): SettingValue<D> {
  switch (def.kind) {
    case 'number': {
      const n =
        typeof value === 'number' && Number.isFinite(value) ? Math.round(value) : def.default;
      return Math.min(def.max, Math.max(def.min, n)) as SettingValue<D>;
    }
    case 'boolean':
      return (typeof value === 'boolean' ? value : def.default) as SettingValue<D>;
    case 'enum':
      return (def.options.includes(value as never) ? value : def.default) as SettingValue<D>;
  }
}

/** The settings of one subject: typed, validated, persisted, reactive. */
type PersistedValues<S extends SettingDefs> = { [K in keyof S]: Persisted<SettingValue<S[K]>> };

export class SubjectSettings<S extends SettingDefs> {
  readonly #def: SubjectSettingsDef<S>;
  readonly #values: PersistedValues<S>;

  constructor(def: SubjectSettingsDef<S>, storage: KeyValueStorage = appStorage) {
    this.#def = def;
    const values: Partial<Record<keyof S, Persisted<string | number | boolean>>> = {};
    for (const id of Object.keys(def.settings) as (keyof S & string)[]) {
      const setting = def.settings[id];
      values[id] = persisted<string | number | boolean>(`${KEY_PREFIX}${def.keyPrefix}:${id}`, {
        parse: parserFor(setting) as (raw: string) => string | number | boolean | undefined,
        default: setting.default,
        storage,
      });
    }
    this.#values = values as unknown as PersistedValues<S>;
  }

  /** The definition of a setting (limits, options) for settings screens. */
  def<K extends keyof S>(id: K): S[K] {
    return this.#def.settings[id];
  }

  #group(id: keyof S) {
    return this.#def.groups?.find((g) => g.keys.includes(id));
  }

  #raw(ids: readonly (keyof S)[]): SettingValues<S> {
    const values = {} as SettingValues<S>;
    for (const id of ids) values[id] = this.#values[id].value;
    return values;
  }

  /** The definitions as normalize sees them; widening literal limits is always sound. */
  #widened(): WidenedDefs<S> {
    return this.#def.settings as unknown as WidenedDefs<S>;
  }

  #ids(): (keyof S)[] {
    return Object.keys(this.#values) as (keyof S)[];
  }

  /** All values, consistent with each other (groups). Reactive. */
  all(): SettingValues<S> {
    let values = this.#raw(this.#ids());
    for (const group of this.#def.groups ?? []) {
      values = group.normalize(values, undefined, this.#widened());
    }
    return values;
  }

  /** One value. Reactive; depends on its own key, or its group's keys. */
  get<K extends keyof S>(id: K): SettingValue<S[K]> {
    const group = this.#group(id);
    if (!group) return this.#values[id].value;
    // Only the group's keys are tracked: other settings do not re-run the reader.
    const values = { ...untrack(() => this.#raw(this.#ids())), ...this.#raw(group.keys) };
    return group.normalize(values, undefined, this.#widened())[id];
  }

  /** Stores a value, made valid first; related values follow it (groups). */
  set<K extends keyof S>(id: K, value: SettingValue<S[K]>): void {
    const valid = coerce(this.#def.settings[id], value);
    const group = this.#group(id);
    if (!group) {
      this.#values[id].value = valid;
      return;
    }
    const all = untrack(() => this.#raw(this.#ids()));
    const next = group.normalize({ ...all, [id]: valid }, id, this.#widened());
    for (const key of group.keys) {
      const v = coerce(this.#def.settings[key], next[key]);
      if (key === id || all[key] !== v) this.#values[key].value = v as SettingValue<S[typeof key]>;
    }
  }
}

type Registry = typeof SUBJECT_SETTINGS;
// A plain cache, not state: nothing renders from it, only from the settings it holds.
// eslint-disable-next-line svelte/prefer-svelte-reactivity
const cache = new Map<SubjectId, SubjectSettings<SettingDefs>>();

/**
 * The settings of a subject, created on first use (one instance per subject,
 * so one per storage key). Per grade from plan step 2.3.
 */
export function subjectSettings<T extends SubjectId>(
  subject: T,
): SubjectSettings<Registry[T]['settings']> {
  let settings = cache.get(subject);
  if (!settings) {
    settings = new SubjectSettings(SUBJECT_SETTINGS[subject] as unknown as SubjectSettingsDef);
    cache.set(subject, settings);
  }
  return settings as unknown as SubjectSettings<Registry[T]['settings']>;
}

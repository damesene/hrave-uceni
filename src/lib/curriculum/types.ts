/** Subjects of the app. A subject's settings are stored under its key prefix. */
export type SubjectId = 'english' | 'math' | 'world';

export type SettingDef =
  | {
      readonly kind: 'number';
      readonly min: number;
      readonly max: number;
      readonly default: number;
    }
  | { readonly kind: 'boolean'; readonly default: boolean }
  | {
      readonly kind: 'enum';
      readonly options: readonly (string | number)[];
      readonly default: string | number;
    };

/** The value type a definition stores. */
export type SettingValue<D extends SettingDef> = D extends { kind: 'boolean' }
  ? boolean
  : D extends { kind: 'enum'; options: readonly (infer O)[] }
    ? O
    : number;

export type SettingDefs = Readonly<Record<string, SettingDef>>;

/** A definition with its literal limits widened, as grade overrides may change them. */
export type WidenedDef<D extends SettingDef> = D extends { kind: 'number' }
  ? {
      readonly kind: 'number';
      readonly min: number;
      readonly max: number;
      readonly default: number;
    }
  : D extends { kind: 'boolean' }
    ? { readonly kind: 'boolean'; readonly default: boolean }
    : D;

export type WidenedDefs<S extends SettingDefs> = { readonly [K in keyof S]: WidenedDef<S[K]> };

export type SettingValues<S extends SettingDefs> = { [K in keyof S]: SettingValue<S[K]> };

/**
 * Settings that must stay consistent with each other (train: min ≤ max).
 * `normalize` gets valid values of the whole subject, the id just changed
 * (undefined when reading) and the definitions in force (grade overrides
 * included, from plan step 2.3); it returns values that are valid again.
 * Only the group's keys may change, and the result may depend only on the
 * group's keys: readers of a grouped setting track just those.
 */
export interface SettingGroup<S extends SettingDefs = SettingDefs> {
  readonly keys: readonly (keyof S)[];
  readonly normalize: (
    values: SettingValues<S>,
    changed: keyof S | undefined,
    defs: WidenedDefs<S>,
  ) => SettingValues<S>;
}

/** Settings of one subject. */
export interface SubjectSettingsDef<S extends SettingDefs = SettingDefs> {
  /** Storage key part: `hrave-uceni:<keyPrefix>:<setting id>`. */
  readonly keyPrefix: string;
  readonly settings: S;
  readonly groups?: readonly SettingGroup<S>[];
}

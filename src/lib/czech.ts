/**
 * Czech plurals, said once for every count on screen ("3 hry", "5 nálepek").
 * No imports: the pure modules (catalogue, economy) and the API use it too.
 */

/** The three forms of a noun: for 1, for 2 to 4, for 0 and 5 and more. */
export type PluralForms = readonly [one: string, few: string, many: string];

/** The form of `forms` for `n`. */
export const pluralForm = (n: number, [one, few, many]: PluralForms): string =>
  n === 1 ? one : n >= 2 && n <= 4 ? few : many;

/** `n` with its noun: "1 hra", "3 hry", "5 her". */
export const plural = (n: number, forms: PluralForms): string => `${n} ${pluralForm(n, forms)}`;

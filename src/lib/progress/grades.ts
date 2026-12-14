/**
 * The grades a game, a purchase or a garden change may name (accounts plan,
 * "No grade in the account"): the app's grade ids, repeated here because the
 * API cannot import the curriculum (it reaches components).
 * `registry.test.ts` keeps it equal to `GRADE_IDS`. Pure, no imports.
 */
export const RECORDED_GRADES = ['1', '2'] as const;

/** A grade id the API takes in a request (a batch game, a purchase, a change). */
export const isRecordedGrade = (value: unknown): value is string =>
  typeof value === 'string' && (RECORDED_GRADES as readonly string[]).includes(value);

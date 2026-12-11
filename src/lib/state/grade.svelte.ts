import type { GradeId } from '#lib/curriculum/grades.js';
import { isGradeId } from '#lib/curriculum/index.js';
import { persisted } from './persisted.svelte.js';
import { KEY_PREFIX } from './storage.js';

/** Storage key of the chosen grade (global, not per grade). */
export const GRADE_KEY = `${KEY_PREFIX}grade`;

/**
 * The grade the child chose in the grade picker, or null before the first
 * choice. A stored grade that no longer exists reads as null. Only the picker
 * writes it (D11): opening a link to another grade never changes it.
 */
export const storedGrade = persisted<GradeId | null>(GRADE_KEY, {
  parse: (raw) => (isGradeId(raw) ? raw : undefined),
  // null is never written (only the picker writes, always a grade); reset() clears.
  serialize: (value) => value ?? '',
  default: null,
});

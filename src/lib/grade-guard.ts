/**
 * D6: a subject, game or variant that exists but is not enabled in the grade
 * redirects to the grade's home. Used by route loads only.
 */
import { redirect } from '@sveltejs/kit';
import { gradeGames, gradeHasSubject, gradeVariants } from '#lib/curriculum/index.js';
import type { SubjectId } from '#lib/curriculum/types.js';
import { routes, type Grade } from '#lib/routes.js';

export function requireSubject(grade: Grade, subject: SubjectId): void {
  if (!gradeHasSubject(grade, subject)) redirect(307, routes.gradeHome(grade));
}

export function requireGame(grade: Grade, subject: SubjectId, game: string): void {
  if (!gradeGames(grade, subject).some((g) => g.slug === game)) {
    redirect(307, routes.gradeHome(grade));
  }
}

export function requireVariant(
  grade: Grade,
  subject: SubjectId,
  game: string,
  variant: string,
): void {
  if (!gradeVariants(grade, subject, game).includes(variant))
    redirect(307, routes.gradeHome(grade));
}

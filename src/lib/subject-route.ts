import { SUBJECTS } from '#lib/curriculum/games.js';
import type { SubjectId } from '#lib/curriculum/types.js';

const IDS = new Set<string>(SUBJECTS.map((s) => s.id));

/**
 * The subject a route belongs to (`/[grade=grade]/<subject>/...`), from the
 * registry's subjects, so a new subject needs no change here; null outside them.
 */
export function routeSubject(routeId: string | null | undefined): SubjectId | null {
  const segment = routeId?.match(/^\/\[grade=grade\]\/([^/]+)/)?.[1];
  return segment && IDS.has(segment) ? (segment as SubjectId) : null;
}

/**
 * Whether a route outside the subjects has the header (PageShell, drawn by the
 * root layout): "Můj pokrok" and every page under it, the login and the grade
 * picker. Only the grade page (and the redirects) have none; the error page
 * has it too (the root layout checks `page.error` itself).
 */
export function inPageShell(routeId: string | null | undefined): boolean {
  if (!routeId) return false;
  return (
    routeId === '/[grade=grade]/me' ||
    routeId.startsWith('/[grade=grade]/me/') ||
    routeId === '/login' ||
    routeId === '/grades'
  );
}

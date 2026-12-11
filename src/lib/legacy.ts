import { error, redirect } from '@sveltejs/kit';
import type { GradeId } from '#lib/curriculum/grades.js';

/**
 * Old URLs still in bookmarks and history, mapped to today's in one hop, the
 * query kept. Legacy redirects never change the stored grade (D11).
 */

/** The grade old URLs without a grade belonged to. */
const LEGACY_GRADE: GradeId = '1';

/** Today's path and query for an old URL, or null when the URL is current. */
export function legacyTarget(pathname: string, search = ''): string | null {
  const path = pathname.replace(/\/+$/, '');
  const match = /^\/(english|math)(\/.*)?$/.exec(path);
  if (!match) return null;
  let rest = match[2] ?? '';
  if (match[1] === 'english') {
    rest = rest
      // Before D5, /english/custom was the word picker.
      .replace(/^\/custom$/, '/custom/select')
      // D5: /english/custom/latest/* became /english/custom/*.
      .replace(/^\/custom\/latest(?=\/|$)/, '/custom');
  }
  return `/${LEGACY_GRADE}/${match[1]}${rest}${search}`;
}

/** The load of the old-URL routes (`/english/...`, `/math/...`): one redirect to today's URL. */
export function legacyLoad({ url }: { url: URL }): never {
  const target = legacyTarget(url.pathname, url.search);
  // Never taken (every /english and /math URL maps): a 404 rather than a redirect with no target.
  if (!target) error(404, 'Tahle stránka neexistuje.');
  redirect(308, target);
}

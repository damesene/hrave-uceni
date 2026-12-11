/**
 * Old URLs still in bookmarks and history, mapped to today's in one hop, the
 * query kept. Legacy redirects never change the stored grade (D11).
 */

/** The grade old URLs without a grade belonged to. */
const LEGACY_GRADE = '1';

/** Today's path and query for an old URL, or null when the URL is current. */
export function legacyTarget(pathname: string, search = ''): string | null {
  const path = pathname.replace(/\/+$/, '');
  const match = /^\/(english|math)(\/.*)?$/.exec(path);
  if (!match) return null;
  // D5: /english/custom/latest/* became /english/custom/*.
  const rest = (match[2] ?? '').replace(/^\/custom\/latest(?=\/|$)/, '/custom');
  return `/${LEGACY_GRADE}/${match[1]}${rest}${search}`;
}

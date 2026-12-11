/**
 * Old URLs still in bookmarks and history, mapped to today's. One function
 * so every legacy redirect goes in one hop (Phase 2 adds the grade prefix here).
 */

/** Today's path and query for an old URL, or null when the URL is current. */
export function legacyTarget(pathname: string, search = ''): string | null {
  // D5: /english/custom/latest/* became /english/custom/*; the picker /english/custom
  // became /english/custom/select, but that URL is now the custom menu, so it stays.
  const match = /^\/english\/custom\/latest(\/.*)?$/.exec(pathname.replace(/\/+$/, ''));
  if (!match) return null;
  return `/english/custom${match[1] ?? ''}${search}`;
}

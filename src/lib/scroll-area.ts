import { afterNavigate, beforeNavigate } from '$app/navigation';

/**
 * Positions of the content area by URL, for the whole visit: they outlive the
 * subject layout (leave to the grade page, come back with back). Keyed by URL,
 * so a URL twice in the history gets its last position for both entries.
 */
const positions = new Map<string, number>();

/**
 * Where a subject's content area is scrolled, handled as SvelteKit handles the
 * page: the top on a new page, the old position on back and forward, kept on a
 * shallow navigation (a tab in the URL, as the album's). On desktop
 * only the content under the header scrolls (SubjectShell), so the page's own
 * scroll handling does not reach it. Call while the layout is created.
 */
export function keepScrollArea(scroller: () => HTMLElement | undefined): void {
  beforeNavigate(({ from }) => {
    const el = scroller();
    if (el && from) positions.set(from.url.href, el.scrollTop);
  });
  afterNavigate(({ type, to, shallow }) => {
    const el = scroller();
    if (!el || shallow) return;
    // afterNavigate runs once the new page is rendered, so it is tall enough.
    el.scrollTop = type === 'popstate' && to ? (positions.get(to.url.href) ?? 0) : 0;
  });
}

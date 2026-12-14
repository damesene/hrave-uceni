import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SUBJECTS } from '#lib/curriculum/games.js';
import { inPageShell, routeSubject } from '#lib/subject-route.js';

const grade = join(import.meta.dirname, '[grade=grade]');

describe('subject layouts', () => {
  // SubjectLayout keeps the scroll area, fades pages in and shows the skeleton:
  // a subject whose layout renders anything else would miss them.
  it('every subject renders SubjectLayout, with its own id', () => {
    for (const { id } of SUBJECTS) {
      const layout = readFileSync(join(grade, id, '+layout.svelte'), 'utf8');
      expect(layout, id).toContain("import SubjectLayout from '../SubjectLayout.svelte';");
      expect(layout, id).toContain(`<SubjectLayout subject="${id}" grade={data.grade}>`);
      expect(layout, id).not.toContain('<SubjectShell');
    }
  });

  it('knows the subject of every subject route, and none of the others', () => {
    for (const { id } of SUBJECTS) {
      expect(routeSubject(`/[grade=grade]/${id}`)).toBe(id);
      expect(routeSubject(`/[grade=grade]/${id}/[wordSet]/[game=englishGame]`)).toBe(id);
    }
    for (const other of ['/', '/grades', '/[grade=grade]', '/english/[...rest]', null])
      expect(routeSubject(other)).toBeNull();
    expect(routeSubject('/[grade=grade]/englishx')).toBeNull();
  });
});

/**
 * Whether a load returns `play: true`: a property of an object it returns (its
 * own level, not a nested object), comments and strings aside.
 */
function returnsPlay(source: string): boolean {
  const code = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  for (const match of code.matchAll(/\breturn\s*\{/g)) {
    let depth = 0;
    let own = '';
    for (const ch of code.slice(match.index + match[0].length - 1)) {
      if (ch === '{') depth++;
      else if (ch === '}') depth--;
      else if (depth === 1) own += ch;
      if (depth === 0) break;
    }
    if (/(^|[\s,])play:\s*true\s*(,|$)/.test(own.replace(/'[^']*'|"[^"]*"|`[^`]*`/g, "''")))
      return true;
  }
  return false;
}

/**
 * A page that plays (a game component, or GameDone at the end) shows the plain
 * sky: its load returns `play: true` (SubjectLayout then turns the motif off).
 * Game components are the ones that start the timer.
 */
describe('game pages', () => {
  const components = join(import.meta.dirname, '..', 'lib', 'components');
  const GAMES = readdirSync(components)
    .filter((f) => f.endsWith('.svelte'))
    .filter((f) => readFileSync(join(components, f), 'utf8').includes('timer.start('))
    .concat('GameDone.svelte');
  const pages = (readdirSync(grade, { recursive: true }) as string[])
    .map((f) => f.split('\\').join('/'))
    .filter((f) => f.endsWith('+page.svelte'));

  it('reads play: true from the returned object only', () => {
    expect(returnsPlay('return { play: true, back };')).toBe(true);
    expect(returnsPlay('return { back,\n play: true\n};')).toBe(true);
    expect(returnsPlay('// play: true\nreturn { back };')).toBe(false);
    expect(returnsPlay('/* play: true */ return { back };')).toBe(false);
    expect(returnsPlay('return { nested: { play: true } };')).toBe(false);
    expect(returnsPlay("return { note: 'play: true' };")).toBe(false);
    expect(returnsPlay('const x = { play: true }; return { x };')).toBe(false);
  });

  it('finds the game components and the pages', () => {
    expect(GAMES).toContain('Quiz.svelte');
    expect(GAMES).toContain('ClockGame.svelte');
    expect(pages.length).toBeGreaterThan(10);
  });

  it.each(pages)('%s returns play: true when it plays', (page) => {
    const source = readFileSync(join(grade, page), 'utf8');
    const plays = GAMES.some((g) => source.includes(`#lib/components/${g}'`));
    const load = join(grade, page.replace('+page.svelte', '+page.ts'));
    const flagged = existsSync(load) && returnsPlay(readFileSync(load, 'utf8'));
    expect(flagged, plays ? 'a game page without play: true' : 'a menu with play: true').toBe(
      plays,
    );
  });
});

/**
 * Pages outside the subjects with the header (PageLayout, drawn by the root
 * layout): the way back and the acorns are the header's, so a page of its own
 * has no back link or balance chip (two ways back confused the children).
 */
describe('pages with the header', () => {
  const routesDir = import.meta.dirname;
  const files = (readdirSync(routesDir, { recursive: true }) as string[])
    .map((f) => f.split('\\').join('/'))
    .filter((f) => f.endsWith('+page.svelte') || f === '+error.svelte');
  /** The route id of a page file (`[grade=grade]/me/+page.svelte` is `/[grade=grade]/me`). */
  const routeId = (file: string) => '/' + file.replace(/\/?\+page\.svelte$/, '');
  const shelled = files.filter((f) => f === '+error.svelte' || inPageShell(routeId(f)));

  it('covers "Můj pokrok" and every page under it, the login and the picker; not the grade page', () => {
    for (const id of ['/[grade=grade]/me', '/[grade=grade]/me/nest', '/login', '/grades'])
      expect(shelled.map(routeId), id).toContain(id);
    expect(shelled.filter((f) => f.includes('/me/')).length).toBeGreaterThanOrEqual(7);
    expect(inPageShell('/[grade=grade]')).toBe(false);
    expect(inPageShell('/[grade=grade]/english')).toBe(false);
    expect(inPageShell('/[grade=grade]/mex')).toBe(false);
  });

  it.each(shelled)('%s has no back link or balance chip of its own', (file) => {
    const source = readFileSync(join(routesDir, file), 'utf8');
    expect(source, 'a back arrow').not.toMatch(/⬅|←|&larr;/);
    expect(source, 'a back test id').not.toMatch(/data-testid="[\w-]*-back"/);
    expect(source, 'a "Zpět" link').not.toMatch(/>\s*Zpět\s*</);
    expect(source, 'a balance chip').not.toMatch(/data-testid="[\w-]*-balance"|aria-label="Máš /);
  });
});

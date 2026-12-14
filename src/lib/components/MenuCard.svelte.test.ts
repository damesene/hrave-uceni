// @vitest-environment jsdom
import { flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it } from 'vitest';
import type { ResolvedPathname } from '$app/types';
import {
  ENGLISH_GAME_DEFS,
  KIND_ICONS,
  MATH_GAME_DEFS,
  WORLD_GAME_DEFS,
} from '#lib/curriculum/games.js';
import type { IconId } from '#lib/icons/icons.js';
import MenuCard from './MenuCard.svelte';

const mounted: ReturnType<typeof mount>[] = [];
afterEach(() => {
  while (mounted.length) unmount(mounted.pop()!);
  document.body.innerHTML = '';
});

function card(props: {
  icon?: IconId;
  emoji?: string;
  name: string;
  stars?: number;
  known?: { known: number; total: number };
}) {
  const target = document.createElement('div');
  document.body.append(target);
  mounted.push(
    mount(MenuCard, {
      target,
      props: { href: '/1' as ResolvedPathname, description: 'x', testid: 't', ...props },
    }),
  );
  flushSync();
  return target;
}

describe('MenuCard', () => {
  const entries = [
    ...[...ENGLISH_GAME_DEFS, ...MATH_GAME_DEFS, ...WORLD_GAME_DEFS].map((g) => [g.name, g.icon]),
    ...Object.entries(KIND_ICONS),
  ] as [string, IconId][];

  it.each(entries)('%s shows its drawn icon, hidden from screen readers', (name, icon) => {
    const el = card({ icon, name });
    const svg = el.querySelector('svg[data-icon]')!;
    expect(svg.getAttribute('data-icon')).toBe(icon);
    expect(svg.getAttribute('aria-hidden')).toBe('true');
    // The drawing is there, not an empty disc, and no emoji tile.
    expect(svg.querySelectorAll('path, rect, circle, ellipse').length).toBeGreaterThan(3);
    expect(el.querySelector('.tile')).toBeNull();
    expect(el.textContent).toContain(name);
  });

  it('gives two icons on one page their own clip ids', () => {
    const a = card({ icon: 'english-chain', name: 'a' });
    const b = card({ icon: 'english-chain', name: 'b' });
    const ids = [a, b].flatMap((el) => [...el.querySelectorAll('[id]')].map((n) => n.id));
    expect(ids.length).toBe(4);
    expect(new Set(ids).size).toBe(4);
  });

  it('shows a word set emoji on a tile instead', () => {
    const el = card({ emoji: '🎒', name: 'Škola' });
    expect(el.querySelector('svg[data-icon]')).toBeNull();
    expect(el.querySelector('.tile')?.textContent).toBe('🎒');
  });

  describe('logged in (accounts plan, A11)', () => {
    it.each([0, 1, 2, 3])(
      '%i stars: three drawn, that many earned, named for screen readers',
      (n) => {
        const el = card({ icon: 'english-quiz', name: 'Kvíz', stars: n });
        const stars = el.querySelector('[data-testid="t-stars"]')!;
        expect(stars.getAttribute('role')).toBe('img');
        expect(stars.getAttribute('aria-label')).toBe(`Nejlepší výsledek: ${n} ze 3 hvězd`);
        expect(stars.querySelectorAll('svg')).toHaveLength(3);
        expect(stars.querySelectorAll('svg.earned')).toHaveLength(n);
      },
    );

    it("shows a unit's words known in words and a bar", () => {
      const el = card({ emoji: '🎒', name: 'Škola', known: { known: 6, total: 10 } });
      const known = el.querySelector('[data-testid="t-known"]')!;
      expect(known.textContent?.trim()).toBe('umím 6 z 10');
      expect(known.querySelector<HTMLElement>('.known-bar > span')!.style.width).toBe('60%');
    });

    it('shows no bar before a word is known', () => {
      const el = card({ emoji: '🎒', name: 'Škola', known: { known: 0, total: 10 } });
      expect(el.querySelector('[data-testid="t-known"]')).toBeNull();
    });

    it('shows neither without them (logged out)', () => {
      const el = card({ icon: 'english-quiz', name: 'Kvíz' });
      expect(el.querySelector('[data-testid="t-stars"]')).toBeNull();
      expect(el.querySelector('[data-testid="t-known"]')).toBeNull();
      expect(el.querySelector('.stars')).toBeNull();
    });
  });
});

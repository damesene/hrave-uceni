// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it } from 'vitest';
import type { RoundResult } from '#lib/progress.js';
import GameProgress from './GameProgress.svelte';

let app: ReturnType<typeof mount> | undefined;
afterEach(() => {
  if (app) unmount(app);
  app = undefined;
  document.body.innerHTML = '';
});

function render(props: {
  results: (RoundResult | undefined)[];
  count: number;
  current?: number;
  label?: string;
  scored?: boolean;
  attached?: boolean;
  frame?: 'right' | 'wrong';
  speaking?: boolean;
}) {
  app = mount(GameProgress, { target: document.body, props });
  flushSync();
  const pills = [...document.body.querySelectorAll('[data-testid="progress-pill"]')];
  return {
    states: pills.map((p) => p.getAttribute('data-state')),
    current: pills.findIndex((p) => p.hasAttribute('data-current')),
    bar: document.body.querySelector('[role="progressbar"]')!,
    strip: document.body.querySelector('[data-testid="game-progress"]')!,
    pills,
  };
}

describe('GameProgress', () => {
  it('a pill per round: results, the current one, the rest to come', () => {
    const { states, current, bar, pills } = render({
      results: ['right', 'wrong'],
      count: 4,
      label: 'Otázka',
      scored: true,
    });
    expect(states).toEqual(['right', 'wrong', 'current', 'future']);
    expect(current).toBe(2);
    expect(bar.getAttribute('aria-valuenow')).toBe('2');
    expect(bar.getAttribute('aria-valuemax')).toBe('4');
    expect(bar.getAttribute('aria-valuetext')).toBe('Otázka 3 z 4, správně 1, špatně 1');
    for (const pill of pills) expect(pill.getAttribute('aria-hidden')).toBe('true');
    // No numbers or icons.
    expect(document.body.textContent?.trim()).toBe('');
  });

  it('a wrong first try shows while the round goes on', () => {
    const { states, current } = render({ results: ['wrong'], count: 3, current: 0, scored: true });
    expect(states).toEqual(['wrong', 'future', 'future']);
    expect(current).toBe(0);
  });

  it('games without judging fill done pills', () => {
    const { states, bar } = render({ results: ['done', 'done'], count: 3, label: 'Dvojice' });
    expect(states).toEqual(['done', 'done', 'current']);
    expect(bar.getAttribute('aria-valuetext')).toBe('Dvojice 3 z 3');
  });

  it('20 rounds: rows of 10', () => {
    render({ results: [], count: 20 });
    const grid = document.body.querySelector<HTMLElement>('.pills')!;
    expect(grid.style.getPropertyValue('--per-row')).toBe('10');
  });

  it('outlines the current pill in the text colour, the same in every subject', () => {
    const source = readFileSync(join(import.meta.dirname, 'GameProgress.svelte'), 'utf8');
    const rule = source.match(/\.pill\.current \{([^}]*)\}/)![1];
    expect(rule).toContain('var(--text)');
    expect(rule).not.toMatch(/--subject|--accent|--speaking/);
    // No subject redefines the text colour.
    const css = readFileSync(join(import.meta.dirname, '..', 'styles', 'global.css'), 'utf8');
    for (const block of css.matchAll(/\[data-subject='\w+'\][^{]*\{([^}]*)\}/g))
      expect(block[1]).not.toMatch(/\s--text:/);
  });

  /*
   * An attached strip's frame follows its card through props, never by reading
   * the card's class names: a renamed class in a game cannot break it.
   */
  it('an attached strip takes the frame and the read-aloud look from its props', () => {
    const classes = (props: Parameters<typeof render>[0]) => {
      const { strip } = render(props);
      const list = [...strip.classList].filter((c) => !c.startsWith('svelte-'));
      if (app) unmount(app);
      app = undefined;
      return list;
    };
    const base = { results: [], count: 3 };
    expect(classes({ ...base, attached: true })).toEqual(['progress', 'glass', 'attached']);
    expect(classes({ ...base, attached: true, frame: 'right' })).toContain('frame-right');
    expect(classes({ ...base, attached: true, frame: 'wrong' })).toContain('frame-wrong');
    expect(classes({ ...base, attached: true, speaking: true })).toContain('speaking');
    // A strip on its own is never framed nor read.
    expect(classes({ ...base, frame: 'wrong', speaking: true })).toEqual(['progress', 'glass']);

    const source = readFileSync(join(import.meta.dirname, 'GameProgress.svelte'), 'utf8');
    expect(source).toMatch(/\.progress\.frame-right \{[^}]*--success-frame/);
    expect(source).toMatch(/\.progress\.frame-wrong \{[^}]*--danger-frame/);
    // The only sibling it looks at is a joined card's hover (the shared .joined).
    for (const [, inner] of source.matchAll(/:has\(\+ :global\(([^)]*)\)/g))
      expect(inner).toBe('.joined:hover');
    const css = readFileSync(join(import.meta.dirname, '..', 'styles', 'global.css'), 'utf8');
    expect(css).toMatch(
      /\n\.progress\.attached\.speaking:not\(#\\#\) \{[^}]*--speaking-ring-above/,
    );
    expect(css).not.toMatch(/\.progress[^{]*:has\(/);
  });
});

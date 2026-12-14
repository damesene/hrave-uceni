// @vitest-environment jsdom
import { flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it } from 'vitest';
import { acornText, acorns } from '#lib/acorns.js';
import AcornAmount from './AcornAmount.svelte';
import AcornText from './AcornText.svelte';

const mounted: ReturnType<typeof mount>[] = [];
afterEach(() => {
  while (mounted.length) unmount(mounted.pop()!);
  document.body.innerHTML = '';
});

function render(component: typeof AcornAmount | typeof AcornText, props: Record<string, unknown>) {
  const target = document.createElement('div');
  document.body.append(target);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  mounted.push(mount(component as any, { target, props }));
  flushSync();
  return target;
}

const words = (el: Element) => el.textContent!.replace(/\s+/g, ' ').trim();

describe('AcornAmount', () => {
  it('shows the number and the drawn acorn, read as words', () => {
    const el = render(AcornAmount, { n: 5 });
    expect(words(el)).toBe('5 žaludů');
    const svg = el.querySelector('svg.acorn')!;
    expect(svg.getAttribute('aria-hidden')).toBe('true');
    expect(el.querySelector('.sr-only')!.textContent!.trim()).toBe('žaludů');
  });

  it('puts the sign before the number and the acorn first when it leads', () => {
    expect(words(render(AcornAmount, { n: 2, sign: '+' }))).toBe('+2 žaludy');
    const lead = render(AcornAmount, { n: 1, lead: true });
    expect(words(lead)).toBe('1 žalud');
    expect(lead.querySelector('.acorn-amount')!.firstElementChild!.tagName).toBe('svg');
  });
});

describe('AcornText', () => {
  it('draws every amount of a text', () => {
    const el = render(AcornText, { text: acornText`Ubrat ${acorns(5)}? Bude mít ${acorns(48)}.` });
    expect(el.querySelectorAll('svg.acorn')).toHaveLength(2);
    expect(words(el)).toBe('Ubrat 5 žaludů? Bude mít 48 žaludů.');
  });
});

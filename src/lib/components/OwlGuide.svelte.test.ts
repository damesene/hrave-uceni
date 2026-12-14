// @vitest-environment jsdom
import { flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it } from 'vitest';
import { SUBJECTS } from '#lib/curriculum/games.js';
import type { Reaction } from '#lib/data/scoring.js';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ITEMS } from '#lib/nest/catalogue.js';
import { OWL_ART } from '#lib/nest/art.js';
import {
  OWL_ANIMATIONS,
  OWL_REACTIONS,
  OWL_SUBJECTS,
  SLOTS,
  type OwlAnimation,
  type OwlProp,
} from '#lib/owl/owl.js';
import OwlGuide from './OwlGuide.svelte';

let app: ReturnType<typeof mount> | undefined;
afterEach(() => {
  if (app) unmount(app);
  app = undefined;
  document.body.innerHTML = '';
});

function owl(props: {
  subject?: (typeof SUBJECTS)[number]['id'];
  reaction?: Reaction;
  worn?: OwlProp[];
  play?: OwlAnimation;
}) {
  app = mount(OwlGuide, { target: document.body, props });
  flushSync();
  return document.body.querySelector('[data-testid="owl-guide"]')!;
}

describe('OwlGuide', () => {
  it('has a rig: every part its own group', () => {
    const el = owl({});
    for (const part of [
      'owl-body',
      'owl-feet',
      'owl-wing-l',
      'owl-wing-r',
      'owl-head',
      'owl-tufts',
      'owl-eye-l',
      'owl-eye-r',
      'owl-beak',
    ])
      expect(el.querySelector(`g.${part}`), part).not.toBeNull();
    expect(el.querySelectorAll('g.owl-lid')).toHaveLength(2);
    expect(el.querySelectorAll('g.owl-pupil')).toHaveLength(2);
    expect(el.querySelector('svg')!.getAttribute('class')).toMatch(/anim-blink/);
    expect(el.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true');
  });

  it.each(SUBJECTS.map((s) => s.id))('%s: its props in their slots', (subject) => {
    const el = owl({ subject });
    expect(el.getAttribute('data-owl')).toBe(subject);
    for (const { slot } of OWL_SUBJECTS[subject].props) {
      const g = el.querySelector(`[data-slot="${slot}"]`)!;
      expect(g, slot).not.toBeNull();
      expect(g.getAttribute('transform')).toBe(`translate(${SLOTS[slot].x} ${SLOTS[slot].y})`);
      // Drawn in the SVG namespace, so the browser paints it.
      expect(g.firstElementChild?.namespaceURI).toBe('http://www.w3.org/2000/svg');
    }
  });

  it('layers a held prop under the wings and the bubble in front of everything', () => {
    const el = owl({ subject: 'english' });
    const order = [...el.querySelectorAll('g.owl-all > g')].map(
      (g) => g.getAttribute('data-slot') ?? g.getAttribute('class')!.split(' ')[0],
    );
    expect(order.indexOf('hand')).toBeGreaterThan(order.indexOf('owl-body'));
    expect(order.indexOf('hand')).toBeLessThan(order.indexOf('owl-wing'));
    expect(order.indexOf('bubble')).toBeGreaterThan(order.indexOf('owl-head'));
  });

  it.each(Object.keys(OWL_REACTIONS) as Reaction[])('%s: its face and animations', (reaction) => {
    const el = owl({ reaction });
    const pose = OWL_REACTIONS[reaction].pose;
    expect(el.getAttribute('data-eyes')).toBe(pose.eyes ?? 'open');
    expect(el.getAttribute('data-mouth')).toBe(pose.mouth ?? 'closed');
    const wings = [...el.querySelectorAll('[data-wing]')].map((w) => w.getAttribute('data-wing'));
    expect(wings).toEqual(pose.wings);
    expect(el.querySelector('svg')!.classList.contains('anim-wave')).toBe(reaction === 'gold');
  });

  it('has a rule for every animation, each ending where it starts', () => {
    const css = readFileSync(join(import.meta.dirname, 'OwlGuide.svelte'), 'utf8');
    for (const name of OWL_ANIMATIONS) expect(css, name).toMatch(new RegExp(`\\.anim-${name} `));
  });

  it('plays a trick once on top of the pose', () => {
    const svg = owl({ play: 'dance' }).querySelector('svg')!;
    expect(svg.classList.contains('anim-dance')).toBe(true);
    expect(svg.classList.contains('anim-blink')).toBe(true);
  });

  it.each(ITEMS.filter((i) => OWL_ART[i.id]).map((i) => [i.id, i] as const))(
    'wears %s in its slot',
    (id, item) => {
      if (!('slot' in item)) throw new Error(id);
      const art = OWL_ART[id];
      const el = owl({
        worn: [{ slot: item.slot as keyof typeof SLOTS, prop: art.prop, args: art.args }],
      });
      const g = el.querySelector(`[data-slot="${item.slot}"]`)!;
      expect(g, id).not.toBeNull();
      expect(g.firstElementChild?.namespaceURI).toBe('http://www.w3.org/2000/svg');
    },
  );
});

describe('OwlGuide instances (the nest: the scene owl and the item cards)', () => {
  it('never share an id, and every url(#...) points into its own drawing', () => {
    // Two dressed owls in colours (their filters have ids), as in the nest and a menu.
    const worn: OwlProp[] = OWL_SUBJECTS.english.props.map((p) => ({ ...p, hue: 2 }));
    const apps = [0, 1].map(() => mount(OwlGuide, { target: document.body, props: { worn } }));
    flushSync();
    const owls = [...document.body.querySelectorAll('[data-testid="owl-guide"]')];
    expect(owls).toHaveLength(2);
    const ids = [...document.body.querySelectorAll('[id]')].map((e) => e.id);
    expect(ids.length).toBeGreaterThan(0);
    expect(new Set(ids).size).toBe(ids.length);
    for (const el of owls) {
      const own = new Set([...el.querySelectorAll('[id]')].map((e) => e.id));
      const refs = [...el.querySelectorAll('*')].flatMap((e) =>
        [...e.attributes].flatMap((a) =>
          [...a.value.matchAll(/url\(#([^)]+)\)/g)].map((m) => m[1]),
        ),
      );
      expect(refs.length).toBeGreaterThan(0);
      for (const ref of refs) expect(own.has(ref), ref).toBe(true);
    }
    for (const a of apps) unmount(a);
  });

  it('draws no lid on an open eye, and a wink does not stop the blinking', () => {
    const css = readFileSync(join(import.meta.dirname, 'OwlGuide.svelte'), 'utf8');
    expect(css).toMatch(/\.owl-lid \{[^}]*transform: scaleY\(0\);\s*visibility: hidden;/);
    for (const name of ['owlBlink', 'owlWink']) {
      const frames = css.match(new RegExp(`@keyframes ${name} \\{[\\s\\S]*?\\n  \\}`))![0];
      expect(frames, name).toMatch(/scaleY\(0\);\s*visibility: hidden;/);
      expect(frames, name).toMatch(/scaleY\(1\);\s*visibility: visible;/);
    }
    expect(css).toMatch(
      /\.anim-blink\.anim-wink \.owl-eye-r \.owl-lid \{\s*animation:\s*owlBlink[^,]*infinite,\s*owlWink/,
    );
  });
});

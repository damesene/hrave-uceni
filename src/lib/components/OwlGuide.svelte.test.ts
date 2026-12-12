// @vitest-environment jsdom
import { flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it } from 'vitest';
import { SUBJECTS } from '#lib/curriculum/games.js';
import type { Reaction } from '#lib/data/scoring.js';
import { OWL_REACTIONS, OWL_SUBJECTS, SLOTS } from '#lib/owl/owl.js';
import OwlGuide from './OwlGuide.svelte';

let app: ReturnType<typeof mount> | undefined;
afterEach(() => {
  if (app) unmount(app);
  app = undefined;
  document.body.innerHTML = '';
});

function owl(props: { subject?: (typeof SUBJECTS)[number]['id']; reaction?: Reaction }) {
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
});

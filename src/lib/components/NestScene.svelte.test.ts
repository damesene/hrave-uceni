// @vitest-environment jsdom
import { flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it } from 'vitest';
import ItemPicture from '#lib/nest/art/ItemPicture.svelte';
import { ITEMS } from '#lib/nest/catalogue.js';
import { emptyNest, use, type NestState } from '#lib/nest/state.js';
import { TRICKS } from '#lib/nest/tricks.js';
import type { OwlAnimation } from '#lib/owl/owl.js';
import NestScene from './NestScene.svelte';

let app: ReturnType<typeof mount> | undefined;
afterEach(() => {
  if (app) unmount(app);
  app = undefined;
  document.body.innerHTML = '';
});

function scene(props: {
  state: NestState;
  eating?: string | null;
  bubble?: boolean;
  onowl?: () => void;
  play?: OwlAnimation | null;
  showing?: boolean;
}) {
  app = mount(NestScene, { target: document.body, props });
  flushSync();
  return document.body.querySelector('[data-testid="nest-scene"]')!;
}

function dressed(...ids: string[]): NestState {
  let state = emptyNest();
  state.owned.push(...ids);
  for (const id of ids) {
    const r = use(state, id);
    if (r.ok) state = r.state;
  }
  return state;
}

describe('NestScene', () => {
  it('draws the plain nest and the owl with her greeting', () => {
    const el = scene({ state: emptyNest() });
    expect(el.getAttribute('data-home')).toBe('home-nest');
    expect(el.querySelector('[data-spot="home"]')).not.toBeNull();
    expect(el.querySelector('[data-slot="bubble"]')).not.toBeNull();
    expect(el.querySelectorAll('[data-spot]')).toHaveLength(1);
  });

  it('places things in their spots, behind or in front of the owl', () => {
    const el = scene({ state: dressed('lantern', 'rug', 'sky-snow', 'home-cosy') });
    const layers = [...el.querySelectorAll('svg.layer')];
    const where = (id: string) =>
      layers.findIndex((svg) => svg.querySelector(`[data-item="${id}"]`) !== null);
    expect(where('lantern')).toBe(0);
    expect(where('sky-snow')).toBe(0);
    expect(where('rug')).toBe(1);
    expect(el.getAttribute('data-home')).toBe('home-cosy');
  });

  it('dresses the owl', () => {
    const el = scene({ state: dressed('crown', 'glasses', 'cape') });
    for (const slot of ['head', 'eyes', 'back'])
      expect(el.querySelector(`[data-slot="${slot}"]`), slot).not.toBeNull();
  });

  it('shows the food in her wings while she eats, with a happy face', () => {
    const el = scene({ state: emptyNest(), eating: 'food-apple' });
    expect(el.querySelector('[data-slot="hand"]')).not.toBeNull();
    const owl = el.querySelector('[data-testid="owl-guide"]')!;
    expect(owl.getAttribute('data-eyes')).toBe('smile');
    expect(owl.getAttribute('data-play')).toBe('eat');
  });

  it('the owl is a button that asks for a trick', () => {
    let taps = 0;
    const el = scene({ state: emptyNest(), onowl: () => taps++ });
    const button = el.querySelector<HTMLButtonElement>('[data-testid="nest-owl"]')!;
    expect(button.getAttribute('aria-label')).toMatch(/trik/);
    button.click();
    expect(taps).toBe(1);
  });
});

describe('ItemPicture', () => {
  it.each(ITEMS.map((i) => i.id))('%s has a picture', (id) => {
    app = mount(ItemPicture, { target: document.body, props: { id } });
    flushSync();
    const svg = document.body.querySelector('svg');
    const emoji = document.body.querySelector('.emoji');
    expect(svg ?? emoji).not.toBeNull();
    // Drawn, and still on a card.
    if (svg) expect(svg.querySelector('path, circle, ellipse, rect')).not.toBeNull();
    expect(document.body.querySelector('.move')).toBeNull();
  });

  it.each(Object.keys(TRICKS) as (keyof typeof TRICKS)[])(
    '%s: a show with its pose, particles and shout while it is on',
    (trick) => {
      const el = scene({ state: emptyNest(), play: trick, showing: true });
      const show = el.querySelector('[data-testid="trick-show"]')!;
      expect(show.getAttribute('data-trick')).toBe(trick);
      expect(show.getAttribute('data-particle')).toBe(TRICKS[trick].particle);
      expect(show.querySelectorAll('.particle').length).toBeGreaterThanOrEqual(6);
      expect(
        show.querySelector('[data-testid="trick-shout"] path:last-child')!.getAttribute('d'),
      ).toMatch(/^M/);
      const svg = el.querySelector('[data-testid="owl-guide"] svg')!;
      expect(svg.classList.contains(`anim-${trick}`)).toBe(true);
      for (const extra of TRICKS[trick].pose.animations ?? [])
        expect(svg.classList.contains(`anim-${extra}`)).toBe(true);
      if (TRICKS[trick].pose.mouth)
        expect(el.querySelector('[data-testid="owl-guide"]')!.getAttribute('data-mouth')).toBe(
          TRICKS[trick].pose.mouth,
        );
    },
  );

  it("the shout takes the speech bubble's place during a show", () => {
    const state = { ...emptyNest(), worn: { ...emptyNest().worn, bubble: 'bubble-ahoj' } };
    const bubble = (el: Element) => el.querySelector('[data-slot="bubble"]');
    expect(bubble(scene({ state, play: 'wave' }))).not.toBeNull();
    unmount(app!);
    expect(bubble(scene({ state, play: 'wave', showing: true }))).toBeNull();
  });

  it('leaves her speech bubble off where she already speaks', () => {
    const state = { ...emptyNest(), worn: { ...emptyNest().worn, bubble: 'bubble-ahoj' } };
    expect(scene({ state, bubble: false }).querySelector('[data-slot="bubble"]')).toBeNull();
  });

  it('shows no trick when the show is off or the owl eats', () => {
    expect(
      scene({ state: emptyNest(), play: 'spin' }).querySelector('[data-testid="trick-show"]'),
    ).toBeNull();
    unmount(app!);
    app = undefined;
    expect(
      scene({
        state: emptyNest(),
        play: 'spin',
        showing: true,
        eating: 'food-apple',
      }).querySelector('[data-testid="trick-show"]'),
    ).toBeNull();
  });
});

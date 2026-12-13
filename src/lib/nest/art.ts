/**
 * The drawings of the nest's items, by item id: owl props (src/lib/owl/props/)
 * for what the owl wears, scene drawings (src/lib/nest/art/) for the rest.
 * Kept apart from the catalogue so the catalogue stays plain data for the API.
 * art.test.ts fails on an item without its drawing (or trick, or bubble text).
 */
import type { Component } from 'svelte';
import type { OwlProp, Slot } from '#lib/owl/owl.js';
import {
  OWL_BUBBLE_AHOJ,
  OWL_BUBBLE_GO,
  OWL_BUBBLE_HELLO,
  OWL_BUBBLE_HOOT,
} from '#lib/icons/glyphs.js';
import Backpack from '#lib/owl/props/Backpack.svelte';
import Beanie from '#lib/owl/props/Beanie.svelte';
import Bow from '#lib/owl/props/Bow.svelte';
import Cape from '#lib/owl/props/Cape.svelte';
import Crown from '#lib/owl/props/Crown.svelte';
import Glasses from '#lib/owl/props/Glasses.svelte';
import Headphones from '#lib/owl/props/Headphones.svelte';
import Scarf from '#lib/owl/props/Scarf.svelte';
import SpeechBubble from '#lib/owl/props/SpeechBubble.svelte';
import SunHat from '#lib/owl/props/SunHat.svelte';
import WizardHat from '#lib/owl/props/WizardHat.svelte';
import Bookshelf from './art/Bookshelf.svelte';
import Butterfly from './art/Butterfly.svelte';
import FlowerPot from './art/FlowerPot.svelte';
import FoodApple from './art/FoodApple.svelte';
import FoodBerries from './art/FoodBerries.svelte';
import FoodCookie from './art/FoodCookie.svelte';
import FoodHoney from './art/FoodHoney.svelte';
import FoodPancake from './art/FoodPancake.svelte';
import FoodPie from './art/FoodPie.svelte';
import FoodSeeds from './art/FoodSeeds.svelte';
import FoodSoup from './art/FoodSoup.svelte';
import Garland from './art/Garland.svelte';
import Hammock from './art/Hammock.svelte';
import Hedgehog from './art/Hedgehog.svelte';
import HomeCosy from './art/HomeCosy.svelte';
import HomeHollow from './art/HomeHollow.svelte';
import HomeNest from './art/HomeNest.svelte';
import HomeTreehouse from './art/HomeTreehouse.svelte';
import FriendLadybird from './art/Ladybird.svelte';
import Lantern from './art/Lantern.svelte';
import Mouse from './art/Mouse.svelte';
import MushroomLamp from './art/MushroomLamp.svelte';
import Owlet from './art/Owlet.svelte';
import Picture from './art/Picture.svelte';
import Rug from './art/Rug.svelte';
import SkyAurora from './art/SkyAurora.svelte';
import SkyFireflies from './art/SkyFireflies.svelte';
import SkyLeaves from './art/SkyLeaves.svelte';
import SkyRainbow from './art/SkyRainbow.svelte';
import SkySnow from './art/SkySnow.svelte';
import SkyStars from './art/SkyStars.svelte';
import Snail from './art/Snail.svelte';
import Swing from './art/Swing.svelte';
import { getItem, type SceneSlot } from './catalogue.js';
import { hueOf } from './colors.js';
import type { NestState } from './state.js';

/* eslint-disable @typescript-eslint/no-explicit-any -- drawings take their own props */
type Drawing = Component<any>;

/** Worn things: an owl prop, in owl units around its slot's anchor (src/lib/owl/owl.ts, SLOTS). */
export const OWL_ART: Record<string, { prop: Drawing; args?: Record<string, unknown> }> = {
  bow: { prop: Bow },
  beanie: { prop: Beanie },
  glasses: { prop: Glasses },
  scarf: { prop: Scarf },
  sunhat: { prop: SunHat },
  headphones: { prop: Headphones },
  backpack: { prop: Backpack },
  cape: { prop: Cape },
  'wizard-hat': { prop: WizardHat },
  crown: { prop: Crown },
  'bubble-ahoj': { prop: SpeechBubble, args: { glyph: OWL_BUBBLE_AHOJ } },
  'bubble-hello': { prop: SpeechBubble, args: { glyph: OWL_BUBBLE_HELLO } },
  'bubble-hoot': { prop: SpeechBubble, args: { glyph: OWL_BUBBLE_HOOT } },
  'bubble-go': { prop: SpeechBubble, args: { glyph: OWL_BUBBLE_GO } },
};

/**
 * Scene things, in the scene's units (viewBox 0 0 400 300) around their spot.
 * Animated ones take `still` (previews); homes take `part` (back, front).
 */
export const SCENE_ART: Record<string, Drawing> = {
  ladybird: FriendLadybird,
  snail: Snail,
  mouse: Mouse,
  butterfly: Butterfly,
  hedgehog: Hedgehog,
  owlet: Owlet,
  'flower-pot': FlowerPot,
  rug: Rug,
  lantern: Lantern,
  picture: Picture,
  garland: Garland,
  'mushroom-lamp': MushroomLamp,
  swing: Swing,
  bookshelf: Bookshelf,
  hammock: Hammock,
  'home-nest': HomeNest,
  'home-cosy': HomeCosy,
  'home-hollow': HomeHollow,
  'home-treehouse': HomeTreehouse,
  'sky-stars': SkyStars,
  'sky-leaves': SkyLeaves,
  'sky-snow': SkySnow,
  'sky-fireflies': SkyFireflies,
  'sky-rainbow': SkyRainbow,
  'sky-aurora': SkyAurora,
};

/** Food, in owl units, held in the owl's `hand` slot while she eats. */
export const FOOD_ART: Record<string, Drawing> = {
  'food-berries': FoodBerries,
  'food-seeds': FoodSeeds,
  'food-apple': FoodApple,
  'food-cookie': FoodCookie,
  'food-honey': FoodHoney,
  'food-pancake': FoodPancake,
  'food-soup': FoodSoup,
  'food-pie': FoodPie,
};

/** The picture of a trick on its shop card. */
export const TRICK_EMOJI: Record<string, string> = {
  wave: '👋',
  wink: '😉',
  dance: '💃',
  hoot: '🎶',
  spin: '🌀',
};

/** Where each scene spot is, and whether it is drawn behind the owl or in front. */
export const SCENE_SPOTS: Record<SceneSlot, { x: number; y: number; layer: 'back' | 'front' }> = {
  home: { x: 0, y: 0, layer: 'back' },
  sky: { x: 0, y: 0, layer: 'back' },
  top: { x: 200, y: 16, layer: 'back' },
  'hang-left': { x: 45, y: 22, layer: 'back' },
  'hang-right': { x: 345, y: 22, layer: 'back' },
  wall: { x: 100, y: 100, layer: 'back' },
  'floor-left': { x: 45, y: 244, layer: 'back' },
  'floor-right': { x: 322, y: 244, layer: 'back' },
  'floor-corner': { x: 372, y: 246, layer: 'back' },
  friend: { x: 276, y: 244, layer: 'front' },
  rug: { x: 200, y: 268, layer: 'front' },
};

/** The worn owl props of a nest state, for OwlGuide's `worn`, each in its colour. */
export function wornProps(state: NestState): OwlProp[] {
  return Object.entries(state.worn).flatMap(([slot, id]) => {
    const art = id ? OWL_ART[id] : undefined;
    if (!art || !id) return [];
    const hue = hueOf(state, id);
    return [{ slot: slot as Slot, prop: art.prop, args: art.args, ...(hue ? { hue } : {}) }];
  });
}

/** The viewBox of an item's picture on its shop card (around its anchor). */
export function previewBox(id: string): string {
  const item = getItem(id);
  if (!item) return '0 0 10 10';
  switch (item.category) {
    case 'home':
    case 'sky':
      return '0 0 400 300';
    case 'food':
      return '-26 -28 52 50';
    case 'friends':
      return '-38 -64 76 70';
    case 'bubbles': {
      const glyph = (OWL_ART[id]?.args?.glyph as { w: number } | undefined)?.w ?? 60;
      const half = glyph / 2 + 16;
      return `${-half} -26 ${half * 2} 62`;
    }
    case 'tricks':
      return '0 0 10 10';
    case 'wear':
      return WEAR_BOXES[item.id] ?? WEAR_BOXES[item.slot];
    case 'decor':
      return DECOR_BOXES[item.id];
  }
}

const WEAR_BOXES: Record<string, string> = {
  head: '-60 -60 120 110',
  'wizard-hat': '-50 -62 100 76',
  crown: '-36 -34 72 50',
  beanie: '-42 -40 84 58',
  sunhat: '-58 -34 116 50',
  headphones: '-60 -26 120 76',
  eyes: '-46 -22 92 44',
  neck: '-44 -14 88 60',
  bow: '-26 -10 52 32',
  backpack: '18 -64 62 86',
  cape: '-64 -20 128 92',
};

const DECOR_BOXES: Record<string, string> = {
  lantern: '-34 -4 68 108',
  garland: '-185 -8 370 70',
  swing: '-36 -4 72 166',
  hammock: '-48 -4 96 180',
  picture: '-32 -84 64 110',
  bookshelf: '-32 -84 64 88',
  'mushroom-lamp': '-34 -64 68 68',
  'flower-pot': '-24 -72 48 76',
  rug: '-78 -16 156 32',
};

/**
 * The drawing of every animal of the owl's world, by id (`ANIMALS` in
 * animals.ts): one picture per animal everywhere (the world, the nest, the
 * album, the feeding places), never an emoji. Each stands on (0, 0), about
 * 70 wide and up to 72 high, and takes `still` (pictures). Kept apart from
 * the rules so those stay plain data for the API; art.test.ts fails on an
 * animal without its drawing.
 */
import type { Component } from 'svelte';
import type { AnimalId } from './animals.js';
import Badger from './art/Badger.svelte';
import Butterfly from './art/Butterfly.svelte';
import Deer from './art/Deer.svelte';
import Hare from './art/Hare.svelte';
import Hedgehog from './art/Hedgehog.svelte';
import Jay from './art/Jay.svelte';
import Ladybird from './art/Ladybird.svelte';
import Mouse from './art/Mouse.svelte';
import Owlet from './art/Owlet.svelte';
import Snail from './art/Snail.svelte';
import Sparrow from './art/Sparrow.svelte';
import Squirrel from './art/Squirrel.svelte';
import Tit from './art/Tit.svelte';

/* eslint-disable @typescript-eslint/no-explicit-any -- drawings take their own props */
type Drawing = Component<any>;

export const ANIMAL_ART: Record<AnimalId, Drawing> = {
  sparrow: Sparrow,
  tit: Tit,
  jay: Jay,
  squirrel: Squirrel,
  deer: Deer,
  hare: Hare,
  hedgehog: Hedgehog,
  badger: Badger,
  snail: Snail,
  butterfly: Butterfly,
  ladybird: Ladybird,
  mouse: Mouse,
  owlet: Owlet,
};

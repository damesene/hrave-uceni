/**
 * The drawings of the garden and the feeder's visitors, by id: kept apart
 * from the rules so those stay plain data for the API. art.test.ts fails on
 * a visitor without its drawing.
 */
import type { Component } from 'svelte';
import Hedgehog from '#lib/nest/art/Hedgehog.svelte';
import type { VisitorId } from '#lib/nest/feeder.js';
import Badger from './art/Badger.svelte';
import Deer from './art/Deer.svelte';
import Hare from './art/Hare.svelte';
import Jay from './art/Jay.svelte';
import Sparrow from './art/Sparrow.svelte';
import Squirrel from './art/Squirrel.svelte';

/* eslint-disable @typescript-eslint/no-explicit-any -- drawings take their own props */
type Drawing = Component<any>;

/** Each visitor standing on (0, 0), about 70 wide and up to 72 high; `still` for previews. */
export const VISITOR_ART: Record<VisitorId, Drawing> = {
  squirrel: Squirrel,
  sparrow: Sparrow,
  // The nest's hedgehog friend, the same animal.
  hedgehog: Hedgehog,
  jay: Jay,
  hare: Hare,
  deer: Deer,
  badger: Badger,
};

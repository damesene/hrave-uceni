import { describe, expect, it } from 'vitest';
import { THING_TERMS } from '../economy/numbers.js';
import { AREAS } from '../garden/seeds.js';
import { FEEDING_PLACE_IDS } from '../nest/animals.js';
import {
  build,
  emptyThings,
  feedingOpen,
  FREE_FEEDING,
  HIVE_AREA,
  normalizeThings,
  THING_IDS,
  THINGS,
} from './things.js';

describe('the things of the world (owner, 2026-12-14)', () => {
  it('every thing has its terms, a name and an accusative; every feeding place stands free or is built', () => {
    expect(Object.keys(THING_TERMS).sort()).toEqual([...THING_IDS].sort());
    for (const id of THING_IDS) {
      expect(THINGS[id].name, id).toBeTruthy();
      expect(THINGS[id].accusative, id).toBeTruthy();
      expect(THINGS[id].price, id).toBe(THING_TERMS[id]!.price);
    }
    for (const place of FEEDING_PLACE_IDS) {
      const builtBy = THING_IDS.filter((id) => THINGS[id].feeding === place);
      expect(builtBy.length + (FREE_FEEDING.includes(place) ? 1 : 0), place).toBe(1);
    }
    expect(FREE_FEEDING).toEqual(['bird-feeder']);
    expect(THINGS.beehive.needs).toBe(HIVE_AREA);
    expect(AREAS[HIVE_AREA]).toBeDefined();
  });

  it('a feeding place stands once built; the bird feeder from the start', () => {
    let s = emptyThings();
    expect(FEEDING_PLACE_IDS.filter((p) => feedingOpen(s, p))).toEqual(['bird-feeder']);
    s = build(build(s, 'krmelec'), 'nut-bowl');
    expect(s.built).toEqual(['nut-bowl', 'krmelec']);
    expect(build(s, 'krmelec')).toBe(s);
    expect(feedingOpen(s, 'krmelec')).toBe(true);
    expect(feedingOpen(s, 'bowl')).toBe(false);
    expect(normalizeThings(JSON.parse(JSON.stringify(s)))).toEqual(s);
    expect(normalizeThings(null)).toEqual(emptyThings());
  });
});

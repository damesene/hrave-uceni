import { describe, expect, it } from 'vitest';
import { TAME_VISITS } from '../economy/numbers.js';
import { emptyGarden, openArea, plant, type GardenState } from '../garden/garden.js';
import { isProduce } from '../garden/seeds.js';
import {
  ANIMAL_IDS,
  ANIMALS,
  animalsToday,
  canFill,
  emptyAnimals,
  FEEDING_PLACE_IDS,
  fill,
  FOODS,
  foodOf,
  foodsAt,
  friendsOf,
  isFriend,
  normalizeAnimals,
  visit,
  type AnimalsState,
} from './animals.js';
import { FRIEND_WISHES } from './wishes.js';

const day = (d: number) => `2026-12-${String(d).padStart(2, '0')}`;
/** Every feeding place standing (the world's things built). */
const ALL = () => true;

describe('the animals (data)', () => {
  it('every feeding animal has exactly one food, at its own place; garden animals none', () => {
    for (const id of ANIMAL_IDS) {
      const comes = ANIMALS[id].comes;
      const foods = FOODS.filter((f) => f.animal === id);
      if (comes.by === 'food') {
        expect(foods, id).toHaveLength(1);
        expect(foods[0].place, id).toBe(comes.place);
      } else expect(foods, id).toEqual([]);
    }
    // Owner: the bird feeder is for birds only; the squirrel has its own bowl.
    expect(foodsAt('bird-feeder').map((f) => f.animal)).toEqual(['sparrow', 'tit', 'jay']);
    expect(foodsAt('krmelec').map((f) => f.animal)).toEqual(['deer', 'hare']);
    expect(foodsAt('bowl').map((f) => f.animal)).toEqual(['hedgehog', 'badger']);
    expect(foodsAt('nut-bowl').map((f) => f.animal)).toEqual(['squirrel']);
    for (const place of FEEDING_PLACE_IDS) expect(foodsAt(place).length).toBeGreaterThan(0);
  });

  it('every food is real produce (grown, never bought); every animal its wishes', () => {
    expect(new Set(FOODS.map((f) => f.id)).size).toBe(FOODS.length);
    for (const f of FOODS) {
      expect(f.produce.length, f.id).toBeGreaterThan(0);
      for (const p of f.produce) expect(isProduce(p), p).toBe(true);
    }
    // Owner, 2026-12-14: each animal's food.
    expect(Object.fromEntries(FOODS.map((f) => [f.animal, f.produce]))).toEqual({
      sparrow: ['grain'],
      tit: ['sunflower-seeds'],
      jay: ['currant', 'strawberry'],
      squirrel: ['hazelnut'],
      deer: ['hay'],
      hare: ['carrot'],
      hedgehog: ['apple'],
      badger: ['honey'],
    });
    expect(Object.keys(FRIEND_WISHES).sort()).toEqual([...ANIMAL_IDS].sort());
    expect(foodOf('snail')).toBeUndefined();
  });
});

describe('feeding, visits and taming (by games, never by chance)', () => {
  it('a place takes one food at a time; the next game brings its animal and eats it', () => {
    let s = fill(emptyAnimals(), 'grain');
    expect(canFill(s, 'bird-feeder')).toBe(false);
    expect(fill(s, 'seeds')).toBe(s);
    s = fill(s, 'hay');
    s = visit(s, day(1), emptyGarden(), ALL);
    expect(s.food).toEqual({});
    expect(s.visits).toEqual({ sparrow: 1, deer: 1 });
    expect(animalsToday(s, day(1))).toEqual(['sparrow', 'deer']);
    expect(animalsToday(s, day(2))).toEqual([]);
    // A game with no food and nothing in the garden: nobody new, today stays.
    expect(visit(s, day(1), emptyGarden(), ALL)).toEqual(s);
  });

  it('a feeding place that does not stand brings no animal; its food waits', () => {
    const s = fill(fill(emptyAnimals(), 'grain'), 'hay');
    const next = visit(s, day(1), emptyGarden(), (place) => place === 'bird-feeder');
    expect(next.visits).toEqual({ sparrow: 1 });
    expect(next.food).toEqual({ krmelec: 'hay' });
  });

  it(`an animal that came ${TAME_VISITS} times is a friend, and stays one`, () => {
    let s: AnimalsState = emptyAnimals();
    for (let i = 0; i < TAME_VISITS; i++) {
      expect(isFriend(s, 'hedgehog')).toBe(false);
      s = visit(fill(s, 'apple'), day(1 + i), emptyGarden(), ALL);
    }
    expect(friendsOf(s)).toEqual(['hedgehog']);
    s = visit(s, day(9), emptyGarden(), ALL);
    expect(isFriend(s, 'hedgehog')).toBe(true);
  });

  it('garden animals come by their sign, one a game, each once a local day', () => {
    let g: GardenState = plant(openArea(emptyGarden(), 'flowerbed'), 'flowerbed', 'lettuce', 0, 0);
    let s = visit(emptyAnimals(), day(1), g, ALL);
    expect(s.visits).toEqual({ snail: 1 });
    // The lettuce in bloom: the butterfly next; the snail came today already.
    g.areas.flowerbed!.plants[0].growth = 2;
    g = { ...g, basket: { carrot: 1 } };
    s = visit(s, day(1), g, ALL);
    s = visit(s, day(1), g, ALL);
    expect(s.visits).toEqual({ snail: 1, butterfly: 1, mouse: 1 });
    // Everyone came today: nobody more.
    expect(visit(s, day(1), g, ALL)).toEqual(s);
    // The next day the snail first again.
    expect(visit(s, day(2), g, ALL).visits.snail).toBe(2);
  });

  it('storage: reads back what it wrote, unknown ids dropped, anything broken empty', () => {
    const s = visit(fill(fill(emptyAnimals(), 'seeds'), 'apple'), day(1), emptyGarden(), ALL);
    const again = fill(s, 'carrot');
    expect(normalizeAnimals(JSON.parse(JSON.stringify(again)))).toEqual(again);
    expect(
      normalizeAnimals({
        version: 1,
        food: { bowl: 'seeds', krmelec: 'cake', 'bird-feeder': 'berries' },
        visits: { unicorn: 3, deer: -1, jay: 2 },
        today: { day: day(1), ids: ['jay', 'unicorn'] },
      }),
    ).toEqual({
      version: 1,
      food: { 'bird-feeder': 'berries' },
      visits: { jay: 2 },
      today: { day: day(1), ids: ['jay'] },
    });
    expect(normalizeAnimals(null)).toEqual(emptyAnimals());
  });
});

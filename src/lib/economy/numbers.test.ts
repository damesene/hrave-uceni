import { describe, expect, it } from 'vitest';
import { ITEMS } from '../nest/catalogue.js';
import {
  CHALLENGES_PER_DAY,
  DAILY_GAME_CAP,
  EARN,
  ITEM_TERMS,
  SEED_PRICE,
  THING_TERMS,
} from './numbers.js';

/**
 * The owner's targets (plan, "F6 decisions"), checked on a simple model of a
 * week: games a day, the share of good games, challenges finished a week.
 */
function week(gamesADay: number, goodShare: number, challenges: number): number {
  const perDay = Math.min(DAILY_GAME_CAP, gamesADay * (EARN.finished + goodShare * EARN.good));
  return Math.round(perDay * 7 + challenges * EARN.challenge);
}

const NORMAL = week(2.5, 0.6, 4);
const ACTIVE = week(6, 0.7, 14);

describe('the economy’s numbers', () => {
  it('brings 30 to 40 acorns in a normal week and 80 to 100 in a very active one', () => {
    expect(NORMAL).toBeGreaterThanOrEqual(30);
    expect(NORMAL).toBeLessThanOrEqual(40);
    expect(ACTIVE).toBeGreaterThanOrEqual(80);
    expect(ACTIVE).toBeLessThanOrEqual(100);
    // The cap is what a very active day earns from games at most.
    expect(DAILY_GAME_CAP * 7 + CHALLENGES_PER_DAY * EARN.challenge * 7).toBeGreaterThan(ACTIVE);
  });

  it('puts the first thing after 2 or 3 games, and everything over months, not days', () => {
    const lasting = ITEMS.filter((i) => !i.starter);
    const cheapest = Math.min(...lasting.map((i) => i.price));
    // A game brings 1 or 2: the cheapest thing after 2 or 3 good games.
    expect(cheapest / (EARN.finished + EARN.good)).toBeLessThanOrEqual(3);
    // Everything kept and every thing of the world built. Food is never bought (owner,
    // 2026-12-14): taming costs only what is sown for it, a seed a meal at most.
    const things = Object.values(THING_TERMS).reduce((n, t) => n + t.price, 0);
    expect(SEED_PRICE.flower).toBeLessThanOrEqual(EARN.finished + EARN.good);
    const all = lasting.reduce((n, i) => n + i.price, 0) + things;
    // Half a school year (about 20 weeks or more) of normal play, about ten weeks very active.
    expect(all / NORMAL).toBeGreaterThanOrEqual(20);
    expect(all / ACTIVE).toBeGreaterThanOrEqual(8);
    // The homes: about one, two and three weeks of normal play.
    expect(
      ['home-cosy', 'home-hollow', 'home-treehouse'].map((id) =>
        Math.round(ITEM_TERMS[id].price / NORMAL),
      ),
    ).toEqual([1, 2, 3]);
  });

  it('opens the things of the world on the bands: a common thing soon, the rest within a week or two', () => {
    const prices = Object.values(THING_TERMS).map((t) => t.price);
    // Common things (5 to 15) and one better one (20 to 30).
    for (const price of prices) expect(price).toBeGreaterThanOrEqual(5);
    for (const price of prices) expect(price).toBeLessThanOrEqual(30);
    // One stands within a few days of normal play, with no unlock.
    const first = Object.values(THING_TERMS).filter((t) => t.unlock.kind === 'none');
    expect(Math.min(...first.map((t) => t.price)) / NORMAL).toBeLessThanOrEqual(0.25);
    // All of them about two weeks of normal play, less than one very active week.
    const all = prices.reduce((a, b) => a + b, 0);
    expect(all / NORMAL).toBeGreaterThanOrEqual(1);
    expect(all / NORMAL).toBeLessThanOrEqual(2.5);
    // Unlocks wait for games played, never for days in a row.
    for (const t of Object.values(THING_TERMS))
      expect(['none', 'games', 'known-words', 'known-facts', 'stickers']).toContain(t.unlock.kind);
  });
});

/**
 * `seed`: a seed sown in an empty plot of the garden of the grade it is bought in (F6b),
 * its price by kind (`SEED_PRICE`), rarer seeds unlocked by learning, the
 * plot open by album stickers (`plotCount`). `{ seed: 'apple', plot: 3 }`.
 */
import { isFree, plant, plotCount, withPlots } from '../../garden/garden.js';
import { getSeed, SEED_PRICE } from '../../garden/seeds.js';
import { unlocked } from '../../nest/catalogue.js';
import { GARDEN } from '../numbers.js';
import type { PurchaseKind } from '../purchase.js';
import { gardenOf, withGarden } from '../yard.js';

const isPlot = (v: unknown): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < GARDEN.maxPlots;

export const seedPurchase: PurchaseKind<{ seed: string; plot: number }> = {
  kind: 'seed',
  stats: true,
  parse(args) {
    const { seed, plot, ...rest } = args;
    if (typeof seed !== 'string' || !getSeed(seed) || !isPlot(plot)) return null;
    return Object.keys(rest).length ? null : { seed, plot };
  },
  price(wallet, { seed, plot }, ctx) {
    const found = getSeed(seed)!;
    const stats = ctx.stats();
    if (!unlocked(found.unlock, stats)) return { ok: false, reason: 'locked' };
    const garden = withPlots(gardenOf(wallet, ctx.grade), plotCount(stats.stickers));
    if (!isFree(garden, plot)) return { ok: false, reason: 'plot' };
    return { ok: true, price: SEED_PRICE[found.kind] };
  },
  apply(wallet, { seed, plot }, ctx) {
    // Rebuilding replays without the stats: the plot was open when it was sown.
    const garden = withPlots(gardenOf(wallet, ctx.grade), plot + 1);
    return withGarden(wallet, ctx.grade, plant(garden, plot, seed));
  },
};

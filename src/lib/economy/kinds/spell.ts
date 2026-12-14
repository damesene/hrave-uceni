/**
 * `spell`: a spell for the day (src/lib/nest/spells.ts), `SPELL_PRICE`,
 * active until the child's local midnight (`ctx.day`, from the request's
 * `tz`). One spell at a time (owner): casting another replaces the active
 * one (it ends, no refund; the page asks first), the same one again while
 * active is refused (`active`), and only after `SPELL_GAMES_TODAY` games
 * finished that day (`games`, `missing` the games left; the wallet's `f`). `{ spell: 'bubbles' }`.
 */
import { isSpellId, type SpellId } from '../../nest/spells.js';
import { SPELL_GAMES_TODAY, SPELL_PRICE } from '../numbers.js';
import type { PurchaseKind } from '../purchase.js';
import type { WalletFile } from '../wallet.js';

/** Games still to finish on `day` before a spell can be cast (0: it can). */
export const spellGamesLeft = (wallet: WalletFile, day: string): number =>
  Math.max(0, SPELL_GAMES_TODAY - (wallet.days[day]?.f ?? 0));

export const spellPurchase: PurchaseKind<{ spell: SpellId }> = {
  kind: 'spell',
  parse(args) {
    const { spell, ...rest } = args;
    return isSpellId(spell) && !Object.keys(rest).length ? { spell } : null;
  },
  price(wallet, { spell }, ctx) {
    if (wallet.nest.spells[spell] === ctx.day) return { ok: false, reason: 'active' };
    const left = spellGamesLeft(wallet, ctx.day);
    if (left > 0) return { ok: false, reason: 'games', missing: left };
    return { ok: true, price: SPELL_PRICE };
  },
  apply(wallet, { spell }, ctx) {
    return { ...wallet, nest: { ...wallet.nest, spells: { [spell]: ctx.day } } };
  },
};

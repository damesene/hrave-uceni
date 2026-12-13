/**
 * `spell`: a spell for the day (src/lib/nest/spells.ts), `SPELL_PRICE`,
 * active until the child's local midnight (`ctx.day`, from the request's
 * `tz`). Spells of other days are dropped when one is cast. `{ spell: 'bubbles' }`.
 */
import { isSpellId, type SpellId } from '../../nest/spells.js';
import { SPELL_PRICE } from '../numbers.js';
import type { PurchaseKind } from '../purchase.js';

export const spellPurchase: PurchaseKind<{ spell: SpellId }> = {
  kind: 'spell',
  parse(args) {
    const { spell, ...rest } = args;
    return isSpellId(spell) && !Object.keys(rest).length ? { spell } : null;
  },
  price(wallet, { spell }, ctx) {
    if (wallet.nest.spells[spell] === ctx.day) return { ok: false, reason: 'active' };
    return { ok: true, price: SPELL_PRICE };
  },
  apply(wallet, { spell }, ctx) {
    const spells = Object.fromEntries(
      Object.entries(wallet.nest.spells).filter(([, day]) => day === ctx.day),
    );
    spells[spell] = ctx.day;
    return { ...wallet, nest: { ...wallet.nest, spells } };
  },
};

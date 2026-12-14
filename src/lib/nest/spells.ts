/**
 * Spells for the day (F6, owner): fireworks, bubbles, balloons, confetti, a
 * rainbow over the nest, bought for `SPELL_PRICE` acorns and active until the
 * child's local midnight. Nothing is lost when one ends: it was for the day.
 * Pure data; how each one looks and moves is its sky behaviour
 * (`SKY_BEHAVIOURS` in src/lib/sky/behaviours.ts), drawn by `SkyEffect` over
 * the nest and over the world's sky, still with reduced motion.
 */
import { acornText, acorns, type AcornText } from '../acorns.js';
import { askText } from './verbs.js';

export const SPELL_IDS = ['fireworks', 'bubbles', 'balloons', 'confetti', 'rainbow'] as const;
export type SpellId = (typeof SPELL_IDS)[number];

export interface SpellDef {
  id: SpellId;
  name: string;
  /** After "Zakouzlit" ("Zakouzlit ohňostroj za 2 žaludy?"). */
  accusative: string;
  /** The pronoun after "Vyměnit" ("Vyměnit ho za bubliny"). */
  pronoun: 'ho' | 'je' | 'ji';
  emoji: string;
}

export const SPELLS: readonly SpellDef[] = [
  { id: 'fireworks', name: 'Ohňostroj', accusative: 'ohňostroj', pronoun: 'ho', emoji: '🎆' },
  { id: 'bubbles', name: 'Bubliny', accusative: 'bubliny', pronoun: 'je', emoji: '🫧' },
  { id: 'balloons', name: 'Balónky', accusative: 'balónky', pronoun: 'je', emoji: '🎈' },
  { id: 'confetti', name: 'Konfety', accusative: 'konfety', pronoun: 'je', emoji: '🎊' },
  {
    id: 'rainbow',
    name: 'Duha nad hnízdem',
    accusative: 'duhu nad hnízdem',
    pronoun: 'ji',
    emoji: '🌈',
  },
];

export const isSpellId = (value: unknown): value is SpellId =>
  typeof value === 'string' && (SPELL_IDS as readonly string[]).includes(value);

export const getSpell = (id: string): SpellDef | undefined => SPELLS.find((s) => s.id === id);

/** The spells active on the child's local `day` (one at most: one spell at a time). */
export function activeSpells(state: { spells: Record<string, string> }, day: string): SpellId[] {
  return SPELL_IDS.filter((id) => state.spells[id] === day);
}

/** The spell active on `day`, which casting another replaces, or null. */
export const activeSpell = (
  state: { spells: Record<string, string> },
  day: string,
): SpellId | null => activeSpells(state, day)[0] ?? null;

/**
 * At most one spell (owner: one at a time): the one of the latest day, the
 * last written of that day (a cast writes the spells anew, so a file with
 * more comes from before the rule or a hand edit).
 */
export function oneSpell(spells: Record<string, string>): Record<string, string> {
  let kept: [string, string] | null = null;
  for (const entry of Object.entries(spells)) if (!kept || entry[1] >= kept[1]) kept = entry;
  return kept ? { [kept[0]]: kept[1] } : {};
}

/**
 * The confirm for a spell: "Zakouzlit bubliny za 2 žaludy?", or with another
 * active "Teď kouzlí ohňostroj. Vyměnit ho za bubliny za 2 žaludy?" (the old
 * one ends, nothing back); the amount drawn with the acorn (`AcornText`).
 */
export function castQuestion(next: SpellDef, active: SpellDef | null, price: number): AcornText {
  if (!active || active.id === next.id) return askText('spell', next.accusative, price);
  return acornText`Teď kouzlí ${active.name.toLocaleLowerCase('cs')}. Vyměnit ${active.pronoun} za ${next.accusative} za ${acorns(price)}?`;
}

/** A spell card before today's games (child words): "Kouzlit jde po 2 hrách dnes (zbývá 1)". */
export function spellLockText(games: number, left: number): string {
  const rest = left === 1 ? 'zbývá 1' : left < 5 ? `zbývají ${left}` : `zbývá ${left}`;
  return `Kouzlit jde po ${games} hrách dnes (${rest})`;
}

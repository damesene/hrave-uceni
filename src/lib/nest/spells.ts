/**
 * Spells for the day (F6, owner): fireworks, bubbles, balloons, confetti, a
 * rainbow over the nest, bought for `SPELL_PRICE` acorns and active until the
 * child's local midnight. Nothing is lost when one ends: it was for the day.
 * Pure data; the drawings are in src/lib/nest/art/Spell*.svelte (`SPELL_ART`
 * in art.ts), still with reduced motion.
 */
export const SPELL_IDS = ['fireworks', 'bubbles', 'balloons', 'confetti', 'rainbow'] as const;
export type SpellId = (typeof SPELL_IDS)[number];

export interface SpellDef {
  id: SpellId;
  name: string;
  /** After "Kouzlit" ("Kouzlit ohňostroj za 2 🌰?"). */
  accusative: string;
  emoji: string;
}

export const SPELLS: readonly SpellDef[] = [
  { id: 'fireworks', name: 'Ohňostroj', accusative: 'ohňostroj', emoji: '🎆' },
  { id: 'bubbles', name: 'Bubliny', accusative: 'bubliny', emoji: '🫧' },
  { id: 'balloons', name: 'Balónky', accusative: 'balónky', emoji: '🎈' },
  { id: 'confetti', name: 'Konfety', accusative: 'konfety', emoji: '🎊' },
  { id: 'rainbow', name: 'Duha nad hnízdem', accusative: 'duhu nad hnízdem', emoji: '🌈' },
];

export const isSpellId = (value: unknown): value is SpellId =>
  typeof value === 'string' && (SPELL_IDS as readonly string[]).includes(value);

export const getSpell = (id: string): SpellDef | undefined => SPELLS.find((s) => s.id === id);

/** The spells active on the child's local `day`, in the list's order. */
export function activeSpells(state: { spells: Record<string, string> }, day: string): SpellId[] {
  return SPELL_IDS.filter((id) => state.spells[id] === day);
}

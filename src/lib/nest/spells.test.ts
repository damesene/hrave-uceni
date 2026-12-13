import { describe, expect, it } from 'vitest';
import { acornPlain } from '../acorns.js';
import { activeSpell, castQuestion, getSpell, oneSpell, spellLockText, SPELLS } from './spells.js';

const spell = (id: string) => getSpell(id)!;

describe('spells: one at a time (owner)', () => {
  it('asks to swap when another is active, plainly otherwise', () => {
    const ask = (next: string, active: string | null) =>
      acornPlain(castQuestion(spell(next), active ? spell(active) : null, 2));
    expect(ask('bubbles', null)).toBe('Zakouzlit bubliny za 2\u00a0žaludy?');
    expect(ask('bubbles', 'fireworks')).toBe(
      'Teď kouzlí ohňostroj. Vyměnit ho za bubliny za 2\u00a0žaludy?',
    );
    expect(ask('fireworks', 'rainbow')).toBe(
      'Teď kouzlí duha nad hnízdem. Vyměnit ji za ohňostroj za 2\u00a0žaludy?',
    );
    expect(castQuestion(spell('bubbles'), null, 2)).toContainEqual({ acorns: 2 });
    for (const s of SPELLS) expect(['ho', 'je', 'ji']).toContain(s.pronoun);
  });

  it('knows the active spell of the day and keeps one at most', () => {
    expect(activeSpell({ spells: { confetti: '2026-12-13' } }, '2026-12-13')).toBe('confetti');
    expect(activeSpell({ spells: { confetti: '2026-12-12' } }, '2026-12-13')).toBeNull();
    expect(oneSpell({ a: '2026-12-12', b: '2026-12-13', c: '2026-12-13' })).toEqual({
      c: '2026-12-13',
    });
    expect(oneSpell({})).toEqual({});
  });

  it('says in child words how many games open the spells', () => {
    expect(spellLockText(2, 1)).toBe('Kouzlit jde po 2 hrách dnes (zbývá 1)');
    expect(spellLockText(2, 2)).toBe('Kouzlit jde po 2 hrách dnes (zbývají 2)');
    expect(spellLockText(5, 5)).toBe('Kouzlit jde po 5 hrách dnes (zbývá 5)');
  });
});

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { acornPlain } from '../acorns.js';
import { askText, VERBS } from './verbs.js';

const src = join(import.meta.dirname, '..', '..');
/** Every source a child can read text from: components, pages, data (not tests, not the dev panel). */
const sources = (readdirSync(src, { recursive: true }) as string[])
  .map((f) => f.split('\\').join('/'))
  .filter((f) => /\.(svelte|ts)$/.test(f) && !/\.test\.ts$/.test(f) && !f.startsWith('lib/dev/'))
  .filter((f) => f !== 'lib/nest/verbs.ts');

describe('the verbs of spending acorns (owner: no "Koupit", no shop)', () => {
  it('words the confirm with the kind’s verb', () => {
    expect(acornPlain(askText('item', 'čepici', 8))).toBe('Získat čepici za 8\u00a0žaludů?');
    expect(acornPlain(askText('food', 'jablko', 1))).toBe('Dát sově jablko za 1\u00a0žalud?');
    expect(acornPlain(askText('feeder', 'semínka', 2))).toBe('Nasypat semínka za 2\u00a0žaludy?');
    for (const verb of Object.values(VERBS)) expect(verb).not.toMatch(/koupit|obchod/i);
  });

  it.each(sources)('%s never says "Koupit" or "obchod"', (file) => {
    const text = readFileSync(join(src, file), 'utf8');
    expect(text).not.toMatch(/[Kk]oupit|[Kk]oupeno|[Oo]bchod/);
  });
});

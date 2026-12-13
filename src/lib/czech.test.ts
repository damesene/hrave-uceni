import { describe, expect, it } from 'vitest';
import { plural } from './czech.js';

describe('Czech plurals', () => {
  it('picks the form for 1, 2 to 4, and 0 or 5 and more', () => {
    const forms = ['hra', 'hry', 'her'] as const;
    expect([0, 1, 2, 4, 5, 22].map((n) => plural(n, forms))).toEqual([
      '0 her',
      '1 hra',
      '2 hry',
      '4 hry',
      '5 her',
      '22 her',
    ]);
  });
});

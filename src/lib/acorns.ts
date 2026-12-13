/**
 * Acorns on screen (owner, 2026-12-13): the points are acorns, drawn as one
 * picture (`Acorn.svelte`), never an emoji. A text with an amount in it is
 * data, an `AcornText`: its strings and its amounts, which `AcornText.svelte`
 * shows as the number and the acorn, and screen readers and tests read as
 * words ("2 žaludy"). No Svelte and relative imports only, so the pure modules
 * (spells, feeder) can word their texts with it.
 */
import { pluralForm, type PluralForms } from './czech.js';

/** "1 žalud", "2 žaludy", "5 žaludů". */
export const ACORN_FORMS: PluralForms = ['žalud', 'žaludy', 'žaludů'];

/** An amount of acorns in a text; `sign` "+" for what comes, "−" for what goes. */
export interface AcornAmount {
  readonly acorns: number;
  readonly sign?: '+' | '−';
}

/** A text with amounts in it: "Zakouzlit bubliny za ", { acorns: 2 }, "?". */
export type AcornText = readonly (string | AcornAmount)[];

/** An amount, to put in `acornText`. */
export const acorns = (n: number, sign?: '+' | '−'): AcornAmount =>
  sign ? { acorns: n, sign } : { acorns: n };

/** The amount in words: "2 žaludy", "+1 žalud" (the sign before the number). */
export const acornWords = ({ acorns: n, sign }: AcornAmount): string =>
  `${sign ?? ''}${n}\u00a0${pluralForm(n, ACORN_FORMS)}`;

const isAmount = (v: unknown): v is AcornAmount =>
  typeof v === 'object' && v !== null && 'acorns' in v;

/**
 * A text from a template: amounts stay parts, anything else is written in.
 * `` acornText`Kouzlit ${name} za ${acorns(2)}?` ``
 */
export function acornText(strings: TemplateStringsArray, ...values: unknown[]): AcornText {
  const parts: (string | AcornAmount)[] = [];
  let text = strings[0];
  values.forEach((value, i) => {
    if (isAmount(value)) {
      if (text) parts.push(text);
      parts.push(value);
      text = '';
    } else text += String(value);
    text += strings[i + 1];
  });
  if (text) parts.push(text);
  return parts;
}

/** The text in words, as a screen reader says it: "Zakouzlit bubliny za 2 žaludy?". */
export const acornPlain = (text: AcornText): string =>
  text.map((part) => (typeof part === 'string' ? part : acornWords(part))).join('');

/** The feeder food drawn as the acorn instead of an emoji (`FeederFood.emoji`). */
export const ACORN_PICTURE = 'acorn';

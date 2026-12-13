import { describe, expect, it } from 'vitest';
import {
  validateCategories,
  validateCauldron,
  validateDictionary,
  validateTrainIncidents,
} from './validate.js';

const word = { id: 'pencil-case', en: 'pencil case', cz: 'penál', emoji: '👝', ipa: 'ˈpensl keɪs' };
const category = (words: unknown[]) => ({ id: 'unit1', name: 'Unit 1', icon: '🎒', words });

describe('validateCategories', () => {
  it('accepts valid categories', () => {
    expect(validateCategories([category([word])])).toHaveLength(1);
  });

  it('accepts a say text for the voice', () => {
    expect(validateCategories([category([{ ...word, say: { cs: 'pucle' } }])])).toHaveLength(1);
    expect(
      validateCategories([category([{ ...word, say: { en: 'pen', cs: 'pero' } }])]),
    ).toHaveLength(1);
  });

  it.each([
    ['no categories', []],
    ['not a list', {}],
    ['a word without id', [category([{ ...word, id: undefined }])]],
    ['an id with spaces', [category([{ ...word, id: 'pencil case' }])]],
    ['an uppercase id', [category([{ ...word, id: 'Bag' }])]],
    ['an id twice in a category', [category([word, { ...word, en: 'case' }])]],
    ['a word without Czech', [category([{ ...word, cz: '' }])]],
    ['a category without words', [category([])]],
    ['a category id twice', [category([word]), category([word])]],
    ['the reserved category id custom', [{ ...category([word]), id: 'custom' }]],
    ['the reserved category id practice', [{ ...category([word]), id: 'practice' }]],
    ['the reserved category id garden', [{ ...category([word]), id: 'garden' }]],
    ['a category id with spaces', [{ ...category([word]), id: 'unit 1' }]],
    ['a non-text ipa', [category([{ ...word, ipa: 3 }])]],
    ['a word without ipa', [category([{ ...word, ipa: undefined }])]],
    ['an empty say', [category([{ ...word, say: {} }])]],
    ['a say in another language', [category([{ ...word, say: { de: 'Stift' } }])]],
    ['a blank say text', [category([{ ...word, say: { cs: ' ' } }])]],
    ['a say list', [category([{ ...word, say: ['pucle'] }])]],
    ['a null say', [category([{ ...word, say: null }])]],
  ])('rejects %s', (_, data) => {
    expect(() => validateCategories(data)).toThrow();
  });
});

describe('validateCauldron', () => {
  const ingredient = (id: string) => ({ id, name: id, emoji: '🧪', color: '#aabbcc' });
  const valid = () => ({
    ingredients: ['a', 'b', 'c', 'd'].map(ingredient),
    recipes: [
      { name: 'two', ings: ['a', 'b'] },
      { name: 'three', ings: ['a', 'b', 'c'] },
      { name: 'four', ings: ['a', 'b', 'c', 'd'] },
    ],
    customers: [{ name: 'Wizard', emoji: '🧙', templates: ['A {potion}, please'] }],
  });

  it('accepts valid data', () => {
    expect(validateCauldron(valid())).toBeTruthy();
  });

  it.each([
    ['an unknown ingredient', (d: ReturnType<typeof valid>) => (d.recipes[0].ings = ['a', 'x'])],
    [
      'an ingredient twice in a recipe',
      (d: ReturnType<typeof valid>) => (d.recipes[0].ings = ['a', 'a']),
    ],
    ['no recipe with 4 ingredients', (d: ReturnType<typeof valid>) => d.recipes.pop()],
    ['a bad color', (d: ReturnType<typeof valid>) => (d.ingredients[0].color = 'red')],
    [
      'a template without {potion}',
      (d: ReturnType<typeof valid>) => (d.customers[0].templates = ['Hi']),
    ],
    ['no customers', (d: ReturnType<typeof valid>) => (d.customers = [])],
  ])('rejects %s', (_, spoil) => {
    const data = valid();
    spoil(data);
    expect(() => validateCauldron(data)).toThrow();
  });
});

describe('validateTrainIncidents', () => {
  const incident = { name: 'tunnel', bg: '#000', thief: '🦝', templates: ['Took {wagon}!'] };

  it('accepts valid data and rejects a template without {wagon}', () => {
    expect(validateTrainIncidents([incident])).toHaveLength(1);
    expect(() => validateTrainIncidents([{ ...incident, templates: ['Took it'] }])).toThrow();
    expect(() => validateTrainIncidents([{ ...incident, thief: '' }])).toThrow();
    expect(() => validateTrainIncidents([])).toThrow();
  });
});

describe('validateDictionary', () => {
  const entry = { en: 'eye', cz: 'oko', emoji: '👁️', ipa: 'aɪ' };

  it('requires en, cz, emoji and ipa', () => {
    expect(validateDictionary([entry])).toHaveLength(1);
    for (const field of ['en', 'cz', 'emoji', 'ipa']) {
      expect(() => validateDictionary([{ ...entry, [field]: '' }]), field).toThrow();
    }
  });
});

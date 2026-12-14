import { describe, expect, it } from 'vitest';
import type { Word } from '#lib/content/types.js';
import { clockItem } from '#lib/progress/items.js';
import { seededRandom } from '#lib/motif-words.js';
import {
  betterText,
  clockRoundOf,
  clockRoundsOf,
  factProblem,
  gradeWords,
  itemLabel,
  minutesOfKind,
  problemRoundsOf,
  quizRounds,
} from './practice.js';

const word = (id: string, en: string, cz: string): Word => ({ id, en, cz, emoji: '🐱', ipa: '' });
const cat = word('cat', 'cat', 'kočka');
const dog = word('dog', 'dog', 'pes');

describe('practice rounds', () => {
  it('a word shared by two units is one word', () => {
    expect(gradeWords([{ words: [cat, dog] }, { words: [cat] }])).toEqual([cat, dog]);
  });

  it('English items become Quiz questions in their direction; unknown words are left out', () => {
    expect(quizRounds(['en:cat:cs-en', 'en:dog:en-cs', 'en:gone:cs-en'], [cat, dog])).toEqual([
      { word: cat, primary: 'cs' },
      { word: dog, primary: 'en' },
    ]);
  });

  it('math facts become problems', () => {
    expect(factProblem('math:7+8')).toEqual({ op: 'add', a: 7, b: 8, answer: 15 });
    expect(factProblem('math:15-9')).toEqual({ op: 'sub', a: 15, b: 9, answer: 6 });
    expect(factProblem('math:3-9')).toBeNull();
    expect(factProblem('en:cat:cs-en')).toBeNull();
    expect(problemRoundsOf(['math:1+1', 'math:2-5', 'math:9-0'])).toHaveLength(2);
  });

  it('a clock item becomes a round of its clock, task and kind of time', () => {
    expect(minutesOfKind('hour')).toEqual([0]);
    expect(minutesOfKind('half')).toEqual([30]);
    expect(minutesOfKind('quarter')).toEqual([15, 45]);
    expect(minutesOfKind('five')).toEqual([5, 10, 20, 25, 35, 40, 50, 55]);
    const random = seededRandom('clock');
    for (const key of [
      'clock:analog:to-words:quarter',
      'clock:digital:to-clock:five',
      'clock:analog:to-clock:hour',
    ]) {
      for (let i = 0; i < 20; i++) {
        const round = clockRoundOf(key, random)!;
        // The round asks exactly the item it was chosen for.
        expect(clockItem(round.kind, round.task, round.time.minutes)).toBe(key);
        if (round.kind === 'analog') expect(round.time.hours).toBeGreaterThanOrEqual(1);
        expect(round.time.hours).toBeLessThanOrEqual(round.kind === 'analog' ? 12 : 23);
      }
    }
    expect(clockRoundsOf(['clock:analog:to-words:half', 'math:1+1'], random)).toHaveLength(1);
  });

  it('says what got better without a gendered verb', () => {
    expect([1, 2, 4, 5, 10].map(betterText)).toEqual([
      'Lepší v 1 věci',
      'Lepší ve 2 věcech',
      'Lepší ve 4 věcech',
      'Lepší v 5 věcech',
      'Lepší v 10 věcech',
    ]);
  });

  it('names the items that got better', () => {
    expect(itemLabel('en:cat:cs-en', [cat])).toBe('🐱 kočka → cat');
    expect(itemLabel('en:cat:en-cs', [cat])).toBe('🐱 cat → kočka');
    expect(itemLabel('en:gone:en-cs', [cat])).toBeNull();
    expect(itemLabel('math:7+8', [])).toBe('7 + 8');
    expect(itemLabel('math:15-9', [])).toBe('15 − 9');
    expect(itemLabel('clock:analog:to-words:half', [])).toBe('Ručičkové hodiny: přečíst půl');
    expect(itemLabel('clock:digital:to-clock:hour', [])).toBe(
      'Digitální hodiny: nastavit celé hodiny',
    );
  });
});

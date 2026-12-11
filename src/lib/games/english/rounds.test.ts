import { describe, expect, it } from 'vitest';
import type { Word } from '#lib/content/types.js';
import { seededRandom } from '../../../../tests/helpers/random.js';
import {
  confusable,
  hasRound,
  pexesoBoard,
  pickRound,
  quizOptions,
  trueFalseCards,
} from './rounds.js';

const w = (id: string, en: string, cz: string): Word => ({ id, en, cz, emoji: '🔤', ipa: 'x' });

/** Homonyms (same English), synonyms (same Czech) and plain words. */
const WORDS: Word[] = [
  w('cold', 'cold', 'nachlazení'),
  w('cold-adj', 'cold', 'studený'),
  w('chicken', 'chicken', 'kuře'),
  w('chicken-meat', 'chicken', 'kuřecí maso'),
  w('mum', 'mum', 'máma'),
  w('mummy', 'mummy', 'Máma'),
  w('cat', 'cat', 'kočka'),
  w('dog', 'dog', 'pes'),
  w('bird', 'bird', 'pták'),
  w('fish', 'fish', 'ryba'),
];
const SEEDS = Array.from({ length: 200 }, (_, i) => i + 1);

function noConfusablePairs(words: Word[]) {
  for (const [i, a] of words.entries()) {
    for (const b of words.slice(i + 1)) expect(confusable(a, b), `${a.id} / ${b.id}`).toBe(false);
  }
}

describe('confusable', () => {
  it('compares English and Czech text, ignoring case and spaces', () => {
    expect(confusable(WORDS[0], WORDS[1])).toBe(true);
    expect(confusable(WORDS[4], WORDS[5])).toBe(true);
    expect(confusable(WORDS[6], WORDS[7])).toBe(false);
    expect(confusable(w('x', ' Cat ', 'kocour'), WORDS[6])).toBe(true);
  });
});

describe('pickRound', () => {
  it('never puts confusable words together and respects the maximum', () => {
    for (const seed of SEEDS) {
      const round = pickRound(WORDS, 6, seededRandom(seed));
      expect(round.length).toBeLessThanOrEqual(6);
      noConfusablePairs(round);
      for (const word of round) expect(WORDS).toContain(word);
    }
  });

  it('fills the round when enough distinct words exist', () => {
    // 7 distinct texts at most (cold, chicken, mum each count once).
    for (const seed of SEEDS) expect(pickRound(WORDS, 20, seededRandom(seed))).toHaveLength(7);
  });

  it('varies with the random source', () => {
    const firsts = new Set(SEEDS.map((seed) => pickRound(WORDS, 3, seededRandom(seed))[0].id));
    expect(firsts.size).toBe(WORDS.length);
  });
});

describe('quizOptions', () => {
  it('has the answer and distractors nobody could mistake for it or each other', () => {
    for (const seed of SEEDS) {
      for (const answer of WORDS) {
        const options = quizOptions(answer, WORDS, 4, seededRandom(seed));
        expect(options).toContain(answer);
        expect(options).toHaveLength(4);
        noConfusablePairs(options);
      }
    }
  });

  it('gives fewer options when the words run out', () => {
    const few = [WORDS[0], WORDS[1], WORDS[6]];
    expect(quizOptions(WORDS[0], few, 4, seededRandom(1))).toHaveLength(2);
  });

  it('puts the answer in every position across seeds', () => {
    const positions = new Set(
      SEEDS.map((seed) => quizOptions(WORDS[6], WORDS, 4, seededRandom(seed)).indexOf(WORDS[6])),
    );
    expect(positions).toEqual(new Set([0, 1, 2, 3]));
  });
});

describe('trueFalseCards', () => {
  for (const primary of ['cs', 'en'] as const) {
    it(`never shows a decoy that is a valid translation (primary ${primary})`, () => {
      const target = primary === 'cs' ? 'en' : 'cs';
      const say = (x: Word, lang: 'cs' | 'en') => (lang === 'en' ? x.en : x.cz).toLowerCase();
      let decoys = 0;
      for (const seed of SEEDS) {
        for (const card of trueFalseCards(WORDS, WORDS, primary, seededRandom(seed))) {
          const valid = WORDS.filter((x) => say(x, primary) === say(card.word, primary)).map((x) =>
            say(x, target),
          );
          expect(valid.includes(card.shownText.toLowerCase())).toBe(card.isCorrect);
          expect(card.isCorrect).toBe(card.decoy === null);
          if (card.decoy) decoys++;
        }
      }
      // About half of the cards are wrong pairings.
      expect(decoys / (SEEDS.length * WORDS.length)).toBeGreaterThan(0.4);
      expect(decoys / (SEEDS.length * WORDS.length)).toBeLessThan(0.6);
    });
  }

  it('filters decoys against the whole word list, not only the round', () => {
    // The round holds one homonym; the other one is only in the word list.
    const round = [WORDS[1], WORDS[6]];
    for (const seed of SEEDS) {
      for (const card of trueFalseCards(round, WORDS, 'en', seededRandom(seed))) {
        if (card.word.id !== 'cold-adj' || !card.decoy) continue;
        expect(card.shownText).not.toBe('nachlazení');
      }
    }
  });

  it('shows the right translation when no decoy is possible', () => {
    const homonyms = [WORDS[0], WORDS[1]];
    for (const seed of SEEDS) {
      for (const card of trueFalseCards(homonyms, homonyms, 'en', seededRandom(seed))) {
        expect(card.isCorrect).toBe(true);
      }
    }
  });
});

describe('pexesoBoard', () => {
  it('has a Czech and an English card per word, distinct ids, no confusable words', () => {
    for (const seed of SEEDS) {
      const board = pexesoBoard(WORDS, 6, seededRandom(seed));
      const words = [...new Set(board.map((c) => c.word))];
      expect(board).toHaveLength(words.length * 2);
      expect(new Set(board.map((c) => c.id)).size).toBe(board.length);
      noConfusablePairs(words);
      for (const word of words) {
        const pair = board.filter((c) => c.word === word);
        expect(pair.map((c) => c.type).sort()).toEqual(['cz', 'en']);
        expect(pair.find((c) => c.type === 'cz')?.text).toBe(word.cz);
        expect(pair.find((c) => c.type === 'en')?.text).toBe(word.en);
      }
      expect(board.length).toBeLessThanOrEqual(12);
    }
  });

  it('uses every distinct word when pairs allow, in varying order', () => {
    expect(pexesoBoard(WORDS, 20, seededRandom(1))).toHaveLength(14);
    const firsts = new Set(SEEDS.map((s) => pexesoBoard(WORDS, 6, seededRandom(s))[0].type));
    expect(firsts).toEqual(new Set(['cz', 'en']));
  });
});

describe('hasRound', () => {
  const x = (id: string, en: string, cz: string) => w(id, en, cz);
  // A is confusable with B (en) and C (cz); B and C fit together.
  const A = x('a', 'x', 'p');
  const B = x('b', 'x', 'q');
  const C = x('c', 'y', 'p');

  it('finds a fitting set whatever the order', () => {
    for (const order of [
      [A, B, C],
      [B, C, A],
      [C, A, B],
    ]) {
      expect(hasRound(order, 2)).toBe(true);
      expect(hasRound(order, 3)).toBe(false);
    }
  });

  it('counts homonyms and synonyms once', () => {
    expect(hasRound(WORDS, 7)).toBe(true);
    expect(hasRound(WORDS, 8)).toBe(false);
    expect(hasRound([WORDS[0], WORDS[1]], 2)).toBe(false);
    expect(hasRound([], 1)).toBe(false);
    expect(hasRound([], 0)).toBe(true);
  });

  it('pickRound plays at least two words whenever the menu allows the game', () => {
    // D words are confusable with B, C and each other; only B + C fit together.
    const hub = Array.from({ length: 8 }, (_, i) => x(`d${i}`, 'x', 'p'));
    for (const seed of SEEDS) {
      expect(pickRound([...hub, B, C], 10, seededRandom(seed)), String(seed)).toHaveLength(2);
    }
  });

  it('pickRound fills a round that a first greedy pick could block', () => {
    for (const seed of SEEDS) expect(pickRound([A, B, C], 3, seededRandom(seed))).toHaveLength(2);
  });
});

import { describe, expect, it } from 'vitest';
import { BATCH_LIMITS, monthOf, parseBatch, randomId, type ResultsBatch } from './batch.js';

const NOW = Date.parse('2026-12-13T10:00:00.000Z');

const batch = (): ResultsBatch => ({
  version: 1,
  id: 'batch-0001',
  games: [
    {
      id: 'game-0001',
      game: 'english:quiz',
      started: '2026-12-13T09:50:00.000Z',
      finished: true,
      result: { correct: 1, total: 2, mode: 'score' },
      seconds: 40,
      answers: [
        { item: 'en:jacket:cs-en', right: true, at: '2026-12-13T09:50:10.000Z' },
        { item: 'en:hat:cs-en', right: false, at: '2026-12-13T09:50:20.000Z' },
      ],
      practised: [],
    },
  ],
});

describe('parseBatch', () => {
  it('accepts what the app sends', () => {
    expect(parseBatch(batch(), NOW)).toEqual(batch());
    const learn = batch();
    learn.games[0] = {
      id: 'game-0002',
      game: 'math:learn',
      variant: 'addition',
      started: '2026-12-13T09:50:00Z',
      finished: false,
      answers: [],
      practised: [],
    };
    expect(parseBatch(learn, NOW)).toEqual(learn);
  });

  const broken: [string, (b: ResultsBatch & Record<string, unknown>) => void][] = [
    ['an unknown key', (b) => (b.user = 'anicka')],
    ['a grade', (b) => (b.grade = '2')],
    ['another version', (b) => ((b as { version: number }).version = 2)],
    ['a short id', (b) => (b.id = 'x')],
    ['no games', (b) => (b.games = [])],
    ['an unknown game', (b) => ((b.games[0] as { game: string }).game = 'english:poker')],
    ['an unknown item', (b) => (b.games[0].answers[0].item = 'en:Jacket:cs-en')],
    [
      'a right that is not boolean',
      (b) => ((b.games[0].answers[0] as { right: unknown }).right = 1),
    ],
    ['a time far ahead', (b) => (b.games[0].answers[0].at = '2027-01-01T00:00:00.000Z')],
    ['a time long ago', (b) => (b.games[0].started = '2025-01-01T00:00:00.000Z')],
    ['a time not ISO', (b) => (b.games[0].started = '13. 12. 2026')],
    [
      'more right than played',
      (b) => (b.games[0].result = { correct: 3, total: 2, mode: 'score' }),
    ],
    ['an unknown mode', (b) => ((b.games[0].result as { mode: string }).mode = 'gold')],
    ['a result of a game not finished', (b) => (b.games[0].finished = false)],
    ['a bad variant', (b) => (b.games[0].variant = '../x')],
    ['a game twice', (b) => b.games.push(structuredClone(b.games[0]))],
    [
      'too many answers',
      (b) =>
        (b.games[0].answers = Array.from({ length: BATCH_LIMITS.answersPerGame + 1 }, () => ({
          item: 'math:1+1',
          right: true,
          at: '2026-12-13T09:50:10.000Z',
        }))),
    ],
  ];
  it.each(broken)('rejects %s', (_name, change) => {
    const b = batch() as ResultsBatch & Record<string, unknown>;
    change(b);
    expect(parseBatch(b, NOW)).toBeNull();
  });

  it('rejects what is not a batch', () => {
    for (const value of [null, 'x', [], 1, { version: 1 }])
      expect(parseBatch(value, NOW)).toBeNull();
  });
});

describe('helpers', () => {
  it('makes ids the parser accepts', () => {
    const ids = new Set(Array.from({ length: 50 }, randomId));
    expect(ids.size).toBe(50);
    for (const id of ids) expect(id).toMatch(/^[A-Za-z0-9_-]{22}$/);
  });

  it('names the month of a time', () => {
    expect(monthOf('2026-12-31T23:59:59.000Z')).toBe('2026-12');
  });
});

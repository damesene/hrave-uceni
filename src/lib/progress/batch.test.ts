import { describe, expect, it } from 'vitest';
import {
  BATCH_LIMITS,
  MAX_GIVEN,
  dayOf,
  givenAnswer,
  parseBatch,
  randomId,
  type ResultsBatch,
} from './batch.js';

const NOW = Date.parse('2026-12-13T10:00:00.000Z');

const batch = (): ResultsBatch => ({
  version: 1,
  id: 'batch-0001',
  games: [
    {
      id: 'game-0001',
      game: 'english:quiz',
      grade: '2',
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
  it('takes the device offset of a game and an arrangement of the nest (F6)', () => {
    const b = batch();
    b.games[0].tz = 60;
    b.nest = { worn: { head: 'beanie', bubble: null }, placed: { home: 'home-cosy' } };
    expect(parseBatch(b, NOW)).toEqual(b);
    // An arrangement alone is a batch; nothing at all is not.
    expect(parseBatch({ ...b, games: [] }, NOW)).toEqual({ ...b, games: [] });
    expect(parseBatch({ version: 1, id: 'batch-0001', games: [] }, NOW)).toBeNull();
    for (const tz of [15 * 60, -13 * 60, 1.5, '60'])
      expect(parseBatch({ ...batch(), games: [{ ...batch().games[0], tz }] }, NOW)).toBeNull();
    for (const nest of [
      { worn: { tail: 'x' }, placed: {} },
      { worn: {}, placed: { home: 3 } },
      { worn: {} },
      { worn: {}, placed: {}, colors: {} },
      { worn: {}, placed: {}, tricks: [] },
      { worn: {}, placed: {}, tricks: ['trick-wave', 'trick-wink', 'trick-hoot', 'trick-spin'] },
      { worn: {}, placed: {}, tricks: ['trick-wave', 'trick-wave'] },
      { worn: {}, placed: {}, tricks: ['trick-wave', null] },
      { worn: {}, placed: {}, tricks: 'trick-wave' },
    ])
      expect(parseBatch({ ...batch(), nest }, NOW)).toBeNull();
  });

  it('takes the active tricks with an arrangement: one to three, each once', () => {
    const b = batch();
    b.nest = { worn: {}, placed: {}, tricks: ['trick-spin', 'trick-wave', 'trick-hoot'] };
    expect(parseBatch(b, NOW)).toEqual(b);
  });

  it('takes the round a game is part of (the mixed watering round), an id only', () => {
    const b = batch();
    b.games[0].round = 'round-0001';
    expect(parseBatch(b, NOW)).toEqual(b);
    for (const round of ['', 'x'.repeat(200), 7, 'a b'])
      expect(parseBatch({ ...batch(), games: [{ ...batch().games[0], round }] }, NOW)).toBeNull();
  });

  it('accepts what the app sends', () => {
    expect(parseBatch(batch(), NOW)).toEqual(batch());
    const learn = batch();
    learn.games[0] = {
      id: 'game-0002',
      game: 'math:learn',
      grade: '1',
      variant: 'addition',
      started: '2026-12-13T09:50:00.000Z',
      finished: false,
      answers: [],
      practised: [],
    };
    expect(parseBatch(learn, NOW)).toEqual(learn);
  });

  const broken: [string, (b: ResultsBatch & Record<string, unknown>) => void][] = [
    ['an unknown key', (b) => (b.user = 'anicka')],
    ['a grade of the batch (each game has its own)', (b) => (b.grade = '2')],
    ['a game without a grade', (b) => delete (b.games[0] as { grade?: string }).grade],
    ['a grade the app does not have', (b) => (b.games[0].grade = '9')],
    ['a grade that is not a text', (b) => ((b.games[0] as { grade: unknown }).grade = 2)],
    ['another version', (b) => ((b as { version: number }).version = 2)],
    ['a short id', (b) => (b.id = 'x')],
    ['no games', (b) => (b.games = [])],
    ['an unknown game', (b) => ((b.games[0] as { game: string }).game = 'english:poker')],
    ['an unknown item', (b) => (b.games[0].answers[0].item = 'en:Jacket:cs-en')],
    [
      'a right that is not boolean',
      (b) => ((b.games[0].answers[0] as { right: unknown }).right = 1),
    ],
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
    [
      'too many answers in all games together',
      (b) => {
        const answers = Array.from({ length: 200 }, () => ({
          item: 'math:1+1',
          right: true,
          at: '2026-12-13T09:50:10.000Z',
        }));
        b.games = [
          { ...b.games[0], answers },
          { ...b.games[0], id: 'game-0002', answers },
        ];
      },
    ],
  ];
  it.each(broken)('rejects %s', (_name, change) => {
    const b = batch() as ResultsBatch & Record<string, unknown>;
    change(b);
    expect(parseBatch(b, NOW)).toBeNull();
  });

  // A device clock set wrong never makes a batch fail: its times become the server's.
  it.each([
    ['3 days ahead', '2026-12-16T10:00:00.000Z'],
    ['in the year 2000', '2000-01-01T08:00:00.000Z'],
  ])('takes times from a clock %s as now', (_name, wrong) => {
    const b = batch();
    b.games[0].started = wrong;
    for (const a of b.games[0].answers) a.at = wrong;
    const parsed = parseBatch(b, NOW)!;
    const now = new Date(NOW).toISOString();
    expect(parsed.games[0].started).toBe(now);
    expect(parsed.games[0].answers.map((a) => a.at)).toEqual([now, now]);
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

  it('names the day of a time', () => {
    expect(dayOf('2026-12-31T23:59:59.000Z')).toBe('2026-12-31');
  });
});

describe('given answers (F3)', () => {
  const withGiven = (g: unknown, right = false) => {
    const b = batch();
    b.games[0].answers[1] = { ...b.games[0].answers[1], right, g } as never;
    return b;
  };

  it('a wrong answer may carry what the child answered', () => {
    expect(parseBatch(withGiven('cap'), NOW)?.games[0].answers[1].g).toBe('cap');
  });

  it('refuses one on a right answer, too long, untrimmed or not text', () => {
    expect(parseBatch(withGiven('cap', true), NOW)).toBeNull();
    expect(parseBatch(withGiven('x'.repeat(MAX_GIVEN + 1)), NOW)).toBeNull();
    expect(parseBatch(withGiven(' cap'), NOW)).toBeNull();
    expect(parseBatch(withGiven(''), NOW)).toBeNull();
    expect(parseBatch(withGiven(14), NOW)).toBeNull();
  });

  it('givenAnswer makes what the parser takes', () => {
    expect(givenAnswer(14)).toBe('14');
    expect(givenAnswer('  hat\n')).toBe('hat');
    expect(givenAnswer('')).toBeUndefined();
    expect(givenAnswer(null)).toBeUndefined();
    expect(givenAnswer('ž'.repeat(40))).toBe('ž'.repeat(MAX_GIVEN));
  });
});

import { describe, expect, it } from 'vitest';
import { applyParentAction, applyToHistory, applyToProgress, rebuildProgress } from './apply.js';
import type { BatchAnswer, ResultsBatch } from './batch.js';
import { emptyHistory, emptyProgress, parseProgress, type ProgressFile } from './files.js';
import {
  DECAY_FLOOR,
  DUE_LEVEL,
  effectiveLevel,
  FIRST_INTERVAL,
  intervalOf,
  isDue,
  MAX_LEVEL,
  nextInterval,
  nextRung,
  REVIEW_LADDER,
} from './review.js';

const DAY = 86_400_000;
const START = Date.parse('2026-01-05T08:00:00.000Z');
const at = (day: number, minute = 0) => new Date(START + day * DAY + minute * 60_000).toISOString();

/** One game per answer, each in its own batch on day `day` (days from START). */
function play(
  progress: ProgressFile,
  answers: { item: string; right: boolean; day: number; minute?: number }[],
): ProgressFile {
  let p = progress;
  answers.forEach((a, n) => {
    const when = at(a.day, a.minute ?? 30 + n);
    const answer: BatchAnswer = { item: a.item, right: a.right, at: when };
    const batch: ResultsBatch = {
      version: 1,
      id: `b-${a.item}-${when}`,
      games: [
        {
          id: `g-${a.item}-${when}`,
          game: 'math:problems',
          grade: '2',
          started: when,
          finished: false,
          answers: [answer],
          practised: [],
        },
      ],
    };
    p = applyToProgress(p, batch, when);
  });
  return p;
}

/** Three right answers on one day: 2, 3, 4 ("umím"). */
const learn = (item: string, day: number) =>
  [0, 1, 2].map((minute) => ({ item, right: true, day, minute }));

describe('the ladder', () => {
  it('7, 14, 30, 60 days, the last kept', () => {
    expect(REVIEW_LADDER).toEqual([7, 14, 30, 60]);
    expect(FIRST_INTERVAL).toBe(7);
    expect([7, 14, 30, 60].map(nextRung)).toEqual([14, 30, 60, 60]);
    expect(nextRung(20)).toBe(30);
  });

  it('an interval only for known items; none stored means the first', () => {
    expect(intervalOf({ l: 3 })).toBeNull();
    expect(intervalOf({ l: 4 })).toBe(7);
    expect(intervalOf({ l: 4, i: 30 })).toBe(30);
  });

  it('first "umím" 7 days, then one step per right answer at or after its due time', () => {
    let p = play(emptyProgress(at(0)), learn('math:3+4', 0));
    expect(p.items['math:3+4']).toMatchObject({ l: 4 });
    expect(p.items['math:3+4'].i).toBeUndefined();
    const steps: (number | undefined)[] = [];
    // Each review on its due day: 7, 14, 30 and 60 days later.
    let day = 0;
    for (const wait of [7, 14, 30, 60, 60]) {
      day += wait;
      p = play(p, [{ item: 'math:3+4', right: true, day }]);
      steps.push(p.items['math:3+4'].i);
      expect(p.items['math:3+4'].l).toBe(4);
    }
    expect(steps).toEqual([14, 30, 60, 60, 60]);
  });

  it('a right answer before the due time keeps the interval', () => {
    let p = play(emptyProgress(at(0)), learn('math:3+4', 0));
    p = play(p, [{ item: 'math:3+4', right: true, day: 7 }]);
    expect(p.items['math:3+4'].i).toBe(14);
    p = play(p, [{ item: 'math:3+4', right: true, day: 10 }]);
    expect(p.items['math:3+4'].i).toBe(14);
    expect(nextInterval({ l: 4, t: at(0), i: 30 }, 4, Date.parse(at(29)))).toBe(30);
    expect(nextInterval({ l: 4, t: at(0), i: 30 }, 4, Date.parse(at(30)))).toBe(60);
  });
});

describe('decay at read time', () => {
  const known = { l: 4, t: at(0), i: 14 };

  it('known until the interval, due (3) past it, learning (2) past twice', () => {
    expect(effectiveLevel(known, Date.parse(at(13, 59)))).toBe(MAX_LEVEL);
    expect(isDue(known, Date.parse(at(13, 59)))).toBe(false);
    expect(effectiveLevel(known, Date.parse(at(14)))).toBe(DUE_LEVEL);
    expect(isDue(known, Date.parse(at(14)))).toBe(true);
    expect(effectiveLevel(known, Date.parse(at(27, 59)))).toBe(DUE_LEVEL);
    expect(effectiveLevel(known, Date.parse(at(28)))).toBe(DECAY_FLOOR);
  });

  it('never below 2 from time alone; items below "umím" never decay', () => {
    expect(effectiveLevel(known, Date.parse(at(3000)))).toBe(2);
    expect(effectiveLevel({ l: 3, t: at(0) }, Date.parse(at(3000)))).toBe(3);
    expect(effectiveLevel({ l: 1, t: at(0) }, Date.parse(at(3000)))).toBe(1);
    expect(isDue({ l: 3, t: at(0) }, Date.parse(at(3000)))).toBe(false);
  });

  it('nothing is written: the stored item stays as it was', () => {
    const p = play(emptyProgress(at(0)), learn('math:3+4', 0));
    const before = structuredClone(p.items['math:3+4']);
    effectiveLevel(p.items['math:3+4'], Date.parse(at(100)));
    expect(p.items['math:3+4']).toEqual(before);
  });
});

describe('answers on known items', () => {
  it('a wrong answer resets the interval and A10 applies (two down from the level now)', () => {
    let p = play(emptyProgress(at(0)), learn('math:3+4', 0));
    p = play(p, [{ item: 'math:3+4', right: true, day: 7 }]);
    expect(p.items['math:3+4'].i).toBe(14);
    p = play(p, [{ item: 'math:3+4', right: false, day: 8 }]);
    expect(p.items['math:3+4']).toMatchObject({ l: 2 });
    expect(p.items['math:3+4'].i).toBeUndefined();
    expect(p.items['math:3+4'].k).toBeUndefined();
    // Known again: the first interval.
    p = play(p, [
      { item: 'math:3+4', right: true, day: 9 },
      { item: 'math:3+4', right: true, day: 9 },
    ]);
    expect(p.items['math:3+4'].l).toBe(4);
    expect(intervalOf(p.items['math:3+4'])).toBe(7);
  });

  it('a wrong answer on a decayed item counts from the level now', () => {
    let p = play(emptyProgress(at(0)), learn('math:3+4', 0));
    p = play(p, [{ item: 'math:3+4', right: false, day: 10 }]);
    expect(p.items['math:3+4'].l).toBe(1);
  });

  it('quick return: a right answer on a decayed item is "umím" again, one step longer', () => {
    let p = play(emptyProgress(at(0)), learn('math:3+4', 0));
    const k = p.items['math:3+4'].k;
    // 20 days off: past twice the 7 days, shown as "učím se".
    expect(effectiveLevel(p.items['math:3+4'], Date.parse(at(20)))).toBe(2);
    p = play(p, [{ item: 'math:3+4', right: true, day: 20 }]);
    expect(p.items['math:3+4']).toMatchObject({ l: 4, i: 14, k, s: 2 });
    expect(effectiveLevel(p.items['math:3+4'], Date.parse(at(20, 30)))).toBe(4);
  });

  it('the acorns see the level before as it counted (due: lower than after)', () => {
    const p = play(emptyProgress(at(0)), learn('math:3+4', 0));
    const seen: number[] = [];
    applyToProgress(
      p,
      {
        version: 1,
        id: 'late',
        games: [
          {
            id: 'late-game',
            game: 'math:problems',
            grade: '2',
            started: at(9),
            finished: false,
            answers: [{ item: 'math:3+4', right: true, at: at(9) }],
            practised: [],
          },
        ],
      },
      at(9),
      { observe: (a) => seen.push(a.level, a.after.l) },
    );
    expect(seen).toEqual([3, 4]);
  });

  it('the album sticker stays when an item decays or is answered wrong', () => {
    let p = play(emptyProgress(at(0)), learn('math:3+4', 0));
    p = play(p, [{ item: 'math:3+4', right: false, day: 30 }]);
    expect(p.items['math:3+4'].s).toBe(2);
  });

  it('a parent\'s "Umí to" keeps a known item\'s interval and starts a new one at the first', () => {
    let p = play(emptyProgress(at(0)), learn('math:3+4', 0));
    p = play(p, [{ item: 'math:3+4', right: true, day: 7 }]);
    p = play(p, [{ item: 'math:5+1', right: true, day: 7 }]);
    p = applyParentAction(p, { item: 'math:3+4', action: 'known', at: at(40) });
    p = applyParentAction(p, { item: 'math:5+1', action: 'known', at: at(40) });
    expect(p.items['math:3+4']).toMatchObject({ l: 4, i: 14, t: at(40) });
    expect(p.items['math:5+1'].i).toBeUndefined();
    expect(effectiveLevel(p.items['math:5+1'], Date.parse(at(40)))).toBe(4);
  });
});

describe('progress.json', () => {
  const file = (item: object) => ({
    version: 1,
    updated: at(0),
    items: { 'math:3+4': { l: 4, r: 3, w: 0, t: at(0), ...item } },
    best: {},
    applied: [],
  });

  it('`i` is a whole number of days from 1 to 365, or left out', () => {
    expect(parseProgress(file({}))).not.toBeNull();
    expect(parseProgress(file({ i: 14 }))).not.toBeNull();
    expect(parseProgress(file({ i: 365 }))).not.toBeNull();
    for (const i of [0, -7, 1.5, 366, '14', null]) expect(parseProgress(file({ i }))).toBeNull();
  });

  it('a rebuild from history writes the same intervals', () => {
    const answers = [
      ...learn('math:3+4', 0),
      ...learn('en:cat:cs-en', 0),
      { item: 'math:3+4', right: true, day: 7 },
      { item: 'en:cat:cs-en', right: true, day: 3 },
      { item: 'math:3+4', right: true, day: 21 },
      { item: 'en:cat:cs-en', right: false, day: 25 },
      { item: 'math:3+4', right: true, day: 100 },
    ];
    const now = at(101);
    let progress = emptyProgress(at(0));
    const days = new Map<string, ReturnType<typeof emptyHistory>>();
    answers.forEach((a, n) => {
      const when = at(a.day, n);
      const batch: ResultsBatch = {
        version: 1,
        id: `b-${n}`,
        games: [
          {
            id: `g-${n}`,
            game: 'math:problems',
            grade: '2',
            started: when,
            finished: false,
            answers: [{ item: a.item, right: a.right, at: when }],
            practised: [],
          },
        ],
      };
      progress = applyToProgress(progress, batch, now);
      const day = when.slice(0, 10);
      days.set(day, applyToHistory(days.get(day) ?? emptyHistory(day), batch, when));
    });
    expect(progress.items['math:3+4'].i).toBe(60);
    const rebuilt = rebuildProgress([...days.values()], now);
    expect(rebuilt.items).toStrictEqual(progress.items);
  });
});

describe('two weeks off', () => {
  it('fresh items are due or learning, well-reviewed ones still known, nothing below 2', () => {
    // 1+1 and 3+3 learnt on day 0, 2+2 reviewed on time up to 60 days; 4+4 "nejde mi".
    let p = play(emptyProgress(at(0)), [
      ...learn('math:1+1', 0),
      ...learn('math:2+2', 0),
      ...learn('math:3+3', 0),
      { item: 'math:4+4', right: false, day: 0 },
    ]);
    let day = 0;
    for (const wait of [7, 14, 30]) {
      day += wait;
      p = play(p, [{ item: 'math:2+2', right: true, day }]);
    }
    // The last day before two weeks off: 3+3 reviewed late (now on 14 days), 5+5 learnt.
    p = play(p, [...learn('math:5+5', day), { item: 'math:3+3', right: true, day }]);
    const back = Date.parse(at(day + 15));
    const levels = Object.fromEntries(
      Object.entries(p.items).map(([k, item]) => [k, effectiveLevel(item, back)]),
    );
    expect(p.items['math:2+2'].i).toBe(60);
    expect(levels['math:2+2']).toBe(4);
    for (const fresh of ['math:1+1', 'math:3+3', 'math:5+5'])
      expect([DUE_LEVEL, DECAY_FLOOR]).toContain(levels[fresh]);
    expect(levels['math:4+4']).toBe(1);
    const fromTime = Object.entries(levels).filter(([k]) => k !== 'math:4+4');
    expect(fromTime.every(([, l]) => l >= DECAY_FLOOR)).toBe(true);
  });
});

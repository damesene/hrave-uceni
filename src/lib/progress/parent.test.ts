import { describe, expect, it } from 'vitest';
import type { HistoryFile, ProgressFile } from './files.js';
import {
  DIRECTION_WORDS,
  durationWords,
  knownWordsByWeek,
  lastDays,
  lastSeen,
  mathGroups,
  mathPattern,
  parseItem,
  struggles,
  totals,
} from './parent.js';

const NOW = new Date(2026, 11, 13, 18, 0); // Sunday 13 December 2026, local time
const iso = (d: Date) => d.toISOString();
const daysAgo = (n: number, hour = 12) => new Date(2026, 11, 13 - n, hour, 0);

describe('math patterns', () => {
  it('subtraction goes over ten when more ones are taken than there are', () => {
    expect(mathPattern(15, '-', 9)).toBe('sub-borrow');
    expect(mathPattern(42, '-', 7)).toBe('sub-borrow');
    expect(mathPattern(52, '-', 17)).toBe('sub-borrow');
    expect(mathPattern(15, '-', 4)).toBe('sub');
    expect(mathPattern(40, '-', 20)).toBe('sub');
    expect(mathPattern(9, '-', 9)).toBe('sub');
  });

  it('addition goes over ten when the ones make 10 or more', () => {
    expect(mathPattern(7, '+', 8)).toBe('add-carry');
    expect(mathPattern(27, '+', 5)).toBe('add-carry');
    expect(mathPattern(25, '+', 15)).toBe('add-carry');
    expect(mathPattern(3, '+', 4)).toBe('add');
    expect(mathPattern(30, '+', 40)).toBe('add');
  });
});

describe('items', () => {
  it('parses the keys the games write', () => {
    expect(parseItem('en:pencil-case:cs-en')).toEqual({
      kind: 'en',
      wordId: 'pencil-case',
      direction: 'cs-en',
    });
    expect(parseItem('math:15-9')).toEqual({ kind: 'math', a: 15, op: '-', b: 9 });
    expect(parseItem('clock:analog:to-words:quarter')).toEqual({
      kind: 'clock',
      variant: 'analog',
      task: 'to-words',
      time: 'quarter',
    });
    expect(parseItem('en:hat:sideways')).toBeNull();
    expect(parseItem('art:1')).toBeNull();
  });

  it('names the directions in Czech words', () => {
    expect(Object.values(DIRECTION_WORDS)).toEqual([
      'česky → anglicky',
      'anglicky → česky',
      'vyslovit',
    ]);
  });
});

describe('what goes wrong', () => {
  const progress: Pick<ProgressFile, 'items'> = {
    items: {
      'en:hat:cs-en': { l: 1, r: 1, w: 3, t: iso(daysAgo(1)) },
      'en:cat:cs-en': { l: 1, r: 0, w: 1, t: iso(daysAgo(0)) },
      'en:dog:cs-en': { l: 4, r: 5, w: 0, t: iso(daysAgo(20)), k: iso(daysAgo(25)) },
      'en:sun:cs-en': { l: 4, r: 5, w: 0, t: iso(daysAgo(2)), k: iso(daysAgo(2)) },
      'en:red:cs-en': { l: 2, r: 1, w: 1, t: iso(daysAgo(2)) },
      'math:15-9': { l: 1, r: 3, w: 6, t: iso(daysAgo(3)) },
      'math:14-8': { l: 3, r: 2, w: 1, t: iso(daysAgo(3)) },
      'math:7+8': { l: 1, r: 0, w: 2, t: iso(daysAgo(3)) },
      'clock:analog:to-words:quarter': { l: 1, r: 0, w: 2, t: iso(daysAgo(4)) },
    },
  };

  it('lists "nejde mi" first (most wrong first), then what is due again', () => {
    const list = struggles(progress, NOW.getTime());
    expect(list.map((s) => [s.key, s.kind])).toEqual([
      ['math:15-9', 'struggling'],
      ['en:hat:cs-en', 'struggling'],
      ['math:7+8', 'struggling'],
      ['clock:analog:to-words:quarter', 'struggling'],
      ['en:cat:cs-en', 'struggling'],
      ['en:dog:cs-en', 'due'],
    ]);
  });

  it('groups math facts by pattern, with the counts of the whole pattern', () => {
    const groups = mathGroups(progress, struggles(progress, NOW.getTime()));
    expect(groups.map((g) => [g.pattern, g.right, g.wrong, g.items.map((s) => s.key)])).toEqual([
      ['sub-borrow', 5, 7, ['math:15-9']],
      ['add-carry', 0, 2, ['math:7+8']],
    ]);
  });
});

describe('words for a parent', () => {
  it('says when an item was last seen', () => {
    expect(lastSeen(undefined, NOW)).toBe('zatím ne');
    expect(lastSeen(iso(daysAgo(0, 1)), NOW)).toBe('dnes');
    expect(lastSeen(iso(daysAgo(1, 23)), NOW)).toBe('včera');
    expect(lastSeen(iso(daysAgo(3)), NOW)).toBe('před 3 dny');
    expect(lastSeen(iso(daysAgo(9)), NOW)).toBe('před týdnem');
    expect(lastSeen(iso(daysAgo(21)), NOW)).toBe('před 3 týdny');
    expect(lastSeen(iso(daysAgo(65)), NOW)).toBe('před 2 měsíci');
  });

  it('says how long', () => {
    expect(durationWords(0)).toBe('0 min');
    expect(durationWords(20)).toBe('méně než minuta');
    expect(durationWords(45 * 60)).toBe('45 min');
    expect(durationWords(3 * 3600)).toBe('3 h');
    expect(durationWords(200 * 60)).toBe('3 h 20 min');
  });
});

describe('the last 30 days', () => {
  it('marks the days played, oldest first', () => {
    const days = lastDays(['2026-11-13', '2026-11-14', '2026-12-01', '2026-12-13'], '2026-12-13');
    expect(days).toHaveLength(30);
    expect(days[0]).toEqual({ day: '2026-11-14', played: true });
    expect(days.at(-1)).toEqual({ day: '2026-12-13', played: true });
    expect(days.filter((d) => d.played).map((d) => d.day)).toEqual([
      '2026-11-14',
      '2026-12-01',
      '2026-12-13',
    ]);
  });

  it('adds up the games and time from a day on', () => {
    const day = (name: string, seconds: number[]): HistoryFile => ({
      version: 1,
      day: name,
      games: seconds.map((s, i) => ({
        id: `game-${name}-${i}`,
        game: 'math:problems',
        started: `${name}T10:00:00.000Z`,
        finished: true,
        seconds: s,
        answers: [],
        practised: [],
        batches: [],
      })),
    });
    expect(totals([day('2026-11-13', [600]), day('2026-12-01', [120, 60])], '2026-11-14')).toEqual({
      games: 2,
      seconds: 180,
    });
  });
});

describe('known words per week', () => {
  it('counts the words known now by when they became known', () => {
    const known = (k: Date) => ({ l: 4, r: 3, w: 0, t: iso(daysAgo(0)), k: iso(k) });
    const progress = {
      items: {
        'en:hat:cs-en': known(daysAgo(20)),
        'en:hat:en-cs': known(daysAgo(10)),
        'en:cat:cs-en': known(daysAgo(3)),
        'en:dog:cs-en': known(daysAgo(0)),
        // Learning: not counted.
        'en:sun:cs-en': { l: 3, r: 2, w: 0, t: iso(daysAgo(0)) },
        'math:7+8': known(daysAgo(30)),
      },
    };
    const weeks = knownWordsByWeek(progress, NOW, 4);
    expect(weeks.map((w) => w.start.getDate())).toEqual([16, 23, 30, 7]);
    // hat is known once both directions are (10 days ago), cat 3, dog today.
    expect(weeks.map((w) => w.known)).toEqual([0, 0, 1, 3]);
  });
});

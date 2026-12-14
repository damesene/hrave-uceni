import { describe, expect, it } from 'vitest';
import { KIND_ICONS, KIND_NAMES } from '#lib/curriculum/games.js';
import {
  albumPages,
  albumSummary,
  CLOCK_PAGES,
  clockPages,
  englishPages,
  mathPages,
  mathSticker,
  stickerItems,
  stickerOf,
  stickerState,
  suggestNew,
  type AlbumUnit,
  type NewOffer,
} from './album.js';
import type { ItemProgress } from './files.js';
import type { GradeProgress } from './summary.js';

const NOW = Date.parse('2026-12-13T10:00:00.000Z');
const RECENT = '2026-12-12T10:00:00.000Z';
const LONG_AGO = '2026-11-01T10:00:00.000Z';
const item = (l: number, s?: 1 | 2 | 3, t = RECENT): ItemProgress => ({
  l,
  r: 1,
  w: 1,
  t,
  ...(s ? { s } : {}),
});

/** A grade's view of the progress (`inGrade`): the items, its best results and games. */
const progress = (
  items: Record<string, ItemProgress>,
  over: Partial<GradeProgress> = {},
): GradeProgress => ({ items, best: {}, recent: [], ...over });

const UNITS: AlbumUnit[] = [
  {
    id: 'unit1',
    name: 'Unit 1 – Škola',
    icon: '🎒',
    words: [
      { id: 'pen', en: 'pen', emoji: '🖊️' },
      { id: 'bag', en: 'bag', emoji: '🎒' },
      { id: 'pen', en: 'pen', emoji: '🖊️' },
    ],
  },
  {
    id: 'unit2',
    name: 'Unit 2 – Barvy',
    icon: '🎨',
    words: [{ id: 'red', en: 'red', emoji: '🔴' }],
  },
];

describe('stickerOf', () => {
  it('an English word holds its directions', () => {
    expect(stickerOf('en:pen:cs-en')).toBe('en:pen');
    expect(stickerOf('en:pen:say')).toBe('en:pen');
  });

  it('math to 10: a pair holds both orders, a family both subtractions', () => {
    expect(stickerOf('math:3+4')).toBe('math:4+3');
    expect(stickerOf('math:4+3')).toBe('math:4+3');
    expect(stickerOf('math:7-4')).toBe('math:7-3');
    expect(stickerOf('math:7-3')).toBe('math:7-3');
    expect(stickerOf('math:5+0')).toBe('math:+0');
    expect(stickerOf('math:5-5')).toBe('math:-0');
    expect(stickerOf('math:37-0')).toBe('math:-0');
  });

  it('math to 20 by result or number subtracted from, to 100 by tens, nothing beyond', () => {
    expect(stickerOf('math:7+8')).toBe('math:=15');
    expect(stickerOf('math:15-9')).toBe('math:15-');
    expect(stickerOf('math:37+45')).toBe('math:+~90');
    expect(stickerOf('math:21-3')).toBe('math:-~30');
    expect(stickerOf('math:60+41')).toBeNull();
    expect(mathSticker(3, '-', 5)).toBeNull();
  });

  it('a clock item is its own sticker', () => {
    expect(stickerOf('clock:analog:to-words:quarter')).toBe('clock:analog:to-words:quarter');
  });
});

describe('pages', () => {
  it('a page per unit, each word once with its emoji', () => {
    const [unit1] = englishPages(UNITS);
    expect(unit1).toMatchObject({ id: 'english-unit1', title: 'Unit 1 – Škola', emoji: '🎒' });
    expect(unit1.stickers.map((s) => [s.id, s.face, s.caption])).toEqual([
      ['en:pen', '🖊️', 'pen'],
      ['en:bag', '🎒', 'bag'],
    ]);
  });

  it("math pages by the grade's numbers; every fact to 100 has its sticker", () => {
    expect(mathPages(10).map((p) => p.id)).toEqual(['math-add-10', 'math-sub-10']);
    expect(mathPages(20).map((p) => p.id)).toEqual([
      'math-add-10',
      'math-sub-10',
      'math-add-20',
      'math-sub-20',
    ]);
    const all = mathPages(100);
    expect(all.map((p) => p.title)).toEqual([
      'Sčítání do 10',
      'Odčítání do 10',
      'Sčítání do 20',
      'Odčítání do 20',
      'Sčítání do 100',
      'Odčítání do 100',
    ]);
    expect(all.map((p) => p.stickers.length)).toEqual([26, 26, 10, 10, 8, 8]);
    const ids = new Set(all.flatMap((p) => p.stickers.map((s) => s.id)));
    expect(ids.size).toBe(88);
    for (let a = 0; a <= 100; a++)
      for (let b = 0; b <= 100; b++) {
        if (a + b <= 100) expect(ids, `${a}+${b}`).toContain(mathSticker(a, '+', b));
        if (b <= a) expect(ids, `${a}-${b}`).toContain(mathSticker(a, '-', b));
      }
    expect(all[0].stickers.slice(0, 4).map((s) => s.face)).toEqual([
      '1 + 1',
      '2 + 1',
      '3 + 1',
      '2 + 2',
    ]);
    expect(all[1].stickers.slice(0, 3).map((s) => s.face)).toEqual(['2 − 1', '3 − 1', '4 − 1']);
    expect(all[3].stickers[0].face).toBe('11 −');
    expect(all[4].stickers[0].face).toBe('21–30');
  });

  it('a range past the grade shows once something of it was played', () => {
    const played = new Set(stickerItems(progress({ 'math:37+45': item(2) })).keys());
    expect(mathPages(20, played).map((p) => p.id)).toContain('math-add-100');
  });

  it('a clock page per clock: each task by kind of time', () => {
    const pages = clockPages(['digital', 'analog']);
    expect(pages.map((p) => p.id)).toEqual(['world-digital', 'world-analog']);
    expect(pages[1].stickers).toHaveLength(8);
    expect(pages[1].stickers[2]).toMatchObject({
      id: 'clock:analog:to-clock:quarter',
      face: 'čtvrt',
      caption: 'nastavím',
    });
    for (const kind of ['digital', 'analog'] as const) {
      expect(CLOCK_PAGES[kind].title).toBe(KIND_NAMES[kind]);
      expect(CLOCK_PAGES[kind].icon).toBe(KIND_ICONS[kind]);
    }
  });
});

describe('states (A14)', () => {
  it('not played, learning, known, due again', () => {
    expect(stickerState(undefined, NOW)).toEqual({ state: 'new', brave: false });
    expect(stickerState([item(1, 1)], NOW).state).toBe('learning');
    expect(stickerState([item(3)], NOW).state).toBe('learning');
    expect(stickerState([item(4, 2)], NOW).state).toBe('known');
    // Known, past its review interval (and past twice it): keeps its colour with 🔁.
    expect(stickerState([item(4, 2, LONG_AGO)], NOW).state).toBe('due');
    const week = new Date(NOW - 8 * 86_400_000).toISOString();
    expect(stickerState([item(4, 2, week)], NOW).state).toBe('due');
    expect(stickerState([{ ...item(4, 2, week), i: 14 }], NOW).state).toBe('known');
  });

  it('never goes back: reached once, a drop is "due"', () => {
    expect(stickerState([item(2, 2)], NOW).state).toBe('due');
    // A word known one way, the other way learning.
    expect(stickerState([item(4, 2), item(2)], NOW).state).toBe('due');
    // From before the mark: level 4 counts as reached.
    expect(stickerState([item(4)], NOW).state).toBe('known');
  });

  it('Odvážlivec: an item that reached "umím" after "nejde mi"', () => {
    expect(stickerState([item(4, 3)], NOW)).toEqual({ state: 'known', brave: true });
    expect(stickerState([item(2, 3)], NOW)).toEqual({ state: 'due', brave: true });
    expect(stickerState([item(3, 1)], NOW).brave).toBe(false);
  });

  it('pages count the stickers reached; the summary counts each sticker once', () => {
    const p = progress({
      'en:pen:cs-en': item(4, 3),
      'en:pen:en-cs': item(4, 2),
      'en:bag:cs-en': item(2),
      'en:red:cs-en': item(4, 2, LONG_AGO),
      'math:3+4': item(4, 3),
      'math:4+3': item(1, 1),
      'math:0+0': { l: 0, r: 0, w: 0, p: 2 },
    });
    const pages = albumPages(
      p,
      [...englishPages([...UNITS, { ...UNITS[1], id: 'again' }]), ...mathPages(10)],
      NOW,
    );
    const unit1 = pages[0];
    expect(unit1.stickers.map((s) => [s.state, s.brave])).toEqual([
      ['known', true],
      ['learning', false],
    ]);
    expect([unit1.earned, unit1.total]).toEqual([1, 2]);
    expect(pages[1].stickers[0].state).toBe('due');
    const add = pages.find((x) => x.id === 'math-add-10')!;
    expect(add.stickers.find((s) => s.id === 'math:4+3')).toMatchObject({
      state: 'due',
      brave: true,
    });
    // Practised only (Pexeso): not played.
    expect(add.stickers.find((s) => s.id === 'math:+0')!.state).toBe('new');
    // "red" shows on two pages, counted once.
    expect(albumSummary(pages)).toEqual({ earned: 3, brave: 2 });
  });
});

describe('suggestNew (A12)', () => {
  const offer: NewOffer = {
    games: [
      { subject: 'english', slug: 'learn' },
      { subject: 'english', slug: 'quiz' },
      { subject: 'math', slug: 'pyramids' },
    ],
    units: UNITS.map((u) => ({ id: u.id, words: u.words.map((w) => w.id) })),
  };
  const best = (correct = 5) => ({
    correct,
    total: 10,
    mode: 'score' as const,
    stars: 1,
    at: RECENT,
  });

  it('a game not played yet, in menu order; an English one in the unit played', () => {
    expect(suggestNew(progress({}), offer, NOW)).toEqual({
      kind: 'game',
      subject: 'english',
      slug: 'learn',
      unit: 'unit1',
    });
    const learnt = progress(
      { 'en:red:cs-en': { l: 0, r: 0, w: 0, p: 1 } },
      { best: { 'english:quiz:practice': best(), 'english:quiz:garden': best() } },
    );
    // Practice and the garden's rounds do not count as the Quiz played.
    expect(suggestNew(learnt, offer, NOW)).toEqual({
      kind: 'game',
      subject: 'english',
      slug: 'quiz',
      unit: 'unit2',
    });
    const quizzed = { ...learnt, best: { 'english:quiz:unit2': best() } };
    expect(suggestNew(quizzed, offer, NOW)).toEqual({
      kind: 'game',
      subject: 'math',
      slug: 'pyramids',
    });
  });

  it('skips an English game the unit cannot fill', () => {
    const canPlay = (slug: string) => slug !== 'learn';
    expect(suggestNew(progress({}), { ...offer, canPlay }, NOW)).toMatchObject({ slug: 'quiz' });
  });

  it('then the first unit not played, then the least advanced, then nothing', () => {
    const allGames = {
      'english:quiz:unit1': best(),
      'math:pyramids:addition': best(),
    };
    const p = progress({ 'en:pen:cs-en': item(4), 'en:bag:cs-en': item(2) }, { best: allGames });
    const learnt = {
      ...p,
      recent: [{ id: 'g', g: 'english:learn' as const, gr: '1', at: RECENT, n: 2 }],
    };
    expect(suggestNew(learnt, offer, NOW)).toEqual({ kind: 'unit', id: 'unit2', fresh: true });
    const both = { ...learnt, items: { ...learnt.items, 'en:red:en-cs': item(2) } };
    expect(suggestNew(both, offer, NOW)).toEqual({ kind: 'unit', id: 'unit2', fresh: false });
    const known = {
      ...both,
      items: { 'en:pen:cs-en': item(4), 'en:bag:cs-en': item(4), 'en:red:en-cs': item(4) },
    };
    expect(suggestNew(known, offer, NOW)).toBeNull();
  });
});

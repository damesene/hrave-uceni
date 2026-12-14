/**
 * "Moje album" and "Něco nového" (accounts plan, A12, A14, F5): computed in
 * the browser from the progress shown (no request). Pure, relative imports
 * only.
 *
 * Every played item belongs to one sticker (`stickerOf`): an English word
 * (its directions together), a math fact group, a clock task and kind of
 * time. A page holds the stickers of an English unit, a math range and
 * operation, or a clock. A sticker is
 * - `new`: nothing of it played yet (grey),
 * - `learning`: played, not known yet (outlined in colour),
 * - `known`: reached "umím" and everything of it played is known now (full colour),
 * - `due`: reached "umím" once, something of it is not known now (a known
 *   item due again, a direction learnt later): full colour with 🔁.
 * Once reached, a sticker never goes back (the item's mark `s`, A15), and
 * `brave` (Odvážlivec 🦁) when an item of it reached "umím" after "nejde mi".
 */
import { effectiveLevel, MAX_LEVEL } from './apply.js';
import type { ItemProgress, ProgressFile } from './files.js';
import { CLOCK_TASKS, CLOCK_TIME_KINDS, keyPart, type ItemKey } from './items.js';
import { unitKnown, type GradeProgress, type ProgressSubject } from './summary.js';

export type StickerState = 'new' | 'learning' | 'known' | 'due';

/**
 * What a page collects, which decides its states and its legend: `learning`
 * (words, facts, clocks: all four states and Odvážlivec; the album), and the
 * friends' book's sections (never in the album): `visits` (the animals: not
 * yet, visiting, a friend) and `gifts` (wishes and sets) with only two,
 * reached (`known`) or not yet (`new`).
 */
export type AlbumKind = 'learning' | 'visits' | 'gifts';

export interface LegendItem {
  state: StickerState;
  brave?: boolean;
  /** Under its sample in the legend. */
  text: string;
  /** After a sticker's label for screen readers ("pen: umím"). */
  name: string;
}

/** The legend of each kind of page; a page shows only these states. */
export const ALBUM_LEGENDS: Readonly<Record<AlbumKind, readonly LegendItem[]>> = {
  learning: [
    { state: 'new', text: 'Čeká na tebe', name: 'čeká na tebe' },
    { state: 'learning', text: 'Učím se', name: 'učím se' },
    { state: 'known', text: 'Umím', name: 'umím' },
    { state: 'due', text: 'Zopakovat', name: 'umím, zopakovat' },
    { state: 'known', brave: true, text: 'Odvážlivec: nešlo to, teď to umím', name: 'Odvážlivec' },
  ],
  visits: [
    { state: 'new', text: 'Ještě nepřišel', name: 'ještě nepřišel' },
    { state: 'learning', text: 'Chodí na návštěvu', name: 'chodí na návštěvu' },
    { state: 'known', text: 'Kamarád', name: 'kamarád' },
  ],
  gifts: [
    { state: 'new', text: 'Ještě ne', name: 'ještě ne' },
    { state: 'known', text: 'Darováno, sbírka hotová', name: 'máš' },
  ],
};

/** A page's legend, from its kind. */
export const albumLegend = (page: { kind?: AlbumKind }): readonly LegendItem[] =>
  ALBUM_LEGENDS[page.kind ?? 'learning'];

export interface StickerDef {
  /** The sticker's id (`en:jacket`, `math:4+3`, `clock:analog:to-words:quarter`). */
  id: string;
  /** What the sticker shows: a word's emoji, a fact, a kind of time. */
  face: string;
  /** The small line under it (an English word, a clock task); may be empty. */
  caption: string;
  /** Its name for screen readers. */
  label: string;
  /** An English sticker's word id (it can read the word aloud). */
  word?: string;
  /** A drawn picture instead of `face`: an animal or a produce of the owl's world. */
  picture?: { animal: string } | { produce: string };
}

export interface AlbumPageDef {
  /** The URL segment (`english-unit1`, `math-add-10`, `world-analog`). */
  id: string;
  /** What it collects (absent: `learning`), so its states and legend. */
  kind?: AlbumKind;
  subject: ProgressSubject;
  title: string;
  /** A unit's emoji, or an icon id of the icon set (math and clock pages). */
  emoji?: string;
  icon?: string;
  stickers: StickerDef[];
}

export interface Sticker extends StickerDef {
  state: StickerState;
  brave: boolean;
}

export interface AlbumPage extends Omit<AlbumPageDef, 'stickers'> {
  stickers: Sticker[];
  /** Stickers reached ("8 z 10"): known and due. */
  earned: number;
  total: number;
}

/** A sticker reached: known now or due again. */
export const isEarned = (s: Pick<Sticker, 'state'>): boolean =>
  s.state === 'known' || s.state === 'due';

// ---------------------------------------------------------------- sticker of an item

const MATH_KEY = /^math:(\d+)([+-])(\d+)$/;

/** The upper end of a math range, by the result (addition) or the number subtracted from. */
export type MathBand = 10 | 20 | 100;

/**
 * A math fact's sticker: up to 10 a fact pair (`4 + 3` holds 3 + 4 too; `7 −
 * 3` holds 7 − 4, the same family), every fact with a zero one sticker per
 * operation, 11 to 20 one per result (addition) or number subtracted from,
 * 21 to 100 one per ten. Null beyond 100.
 */
export function mathSticker(a: number, op: '+' | '-', b: number): string | null {
  const top = op === '+' ? a + b : a;
  if (op === '-' && b > a) return null;
  if (a === 0 || b === 0 || (op === '-' && a === b)) return `math:${op}0`;
  if (top <= 10) {
    if (op === '+') return `math:${Math.max(a, b)}+${Math.min(a, b)}`;
    return `math:${a}-${Math.min(b, a - b)}`;
  }
  if (top <= 20) return op === '+' ? `math:=${top}` : `math:${top}-`;
  if (top <= 100) return `math:${op}~${Math.ceil(top / 10) * 10}`;
  return null;
}

/** The band of a math sticker id. */
function mathBand(id: string): MathBand {
  if (id.includes('~')) return 100;
  return id.startsWith('math:=') || /^math:\d+-$/.test(id) ? 20 : 10;
}

/** The sticker an item belongs to, or null (a fact beyond 100). */
export function stickerOf(key: ItemKey): string | null {
  if (key.startsWith('en:')) return `en:${keyPart(key, 1)}`;
  if (key.startsWith('clock:')) return key;
  const m = key.match(MATH_KEY);
  return m ? mathSticker(Number(m[1]), m[2] as '+' | '-', Number(m[3])) : null;
}

// ---------------------------------------------------------------- pages

/** A unit as the album needs it (from the grade's words.json). */
export interface AlbumUnit {
  id: string;
  name: string;
  icon: string;
  words: readonly { id: string; en: string; emoji: string }[];
}

export function englishPages(units: readonly AlbumUnit[]): AlbumPageDef[] {
  return units.map((unit) => {
    const seen = new Set<string>();
    const stickers: StickerDef[] = [];
    for (const w of unit.words) {
      if (seen.has(w.id)) continue;
      seen.add(w.id);
      stickers.push({ id: `en:${w.id}`, face: w.emoji, caption: w.en, label: w.en, word: w.id });
    }
    return {
      id: `english-${unit.id}`,
      subject: 'english' as const,
      title: unit.name,
      emoji: unit.icon,
      stickers,
    };
  });
}

const OPS = [
  { op: '+', slug: 'add', name: 'Sčítání', icon: 'math-addition' },
  { op: '-', slug: 'sub', name: 'Odčítání', icon: 'math-subtraction' },
] as const;

/** The stickers of a math page, in order. */
function mathStickers(op: '+' | '-', band: MathBand): StickerDef[] {
  const sign = op === '+' ? '+' : '−';
  const out: StickerDef[] = [];
  if (band === 10) {
    // In order of the result (addition) or the number subtracted from.
    for (let top = 2; top <= 10; top++)
      for (let small = 1; small <= top / 2; small++) {
        const [a, b] = op === '+' ? [top - small, small] : [top, small];
        const face = `${a} ${sign} ${b}`;
        out.push({ id: `math:${a}${op}${b}`, face, caption: '', label: face });
      }
    out.push({ id: `math:${op}0`, face: `${sign} 0`, caption: 's nulou', label: `${sign} 0` });
  } else if (band === 20) {
    for (let top = 11; top <= 20; top++)
      out.push(
        op === '+'
          ? { id: `math:=${top}`, face: `= ${top}`, caption: '', label: `výsledek ${top}` }
          : { id: `math:${top}-`, face: `${top} −`, caption: '', label: `${top} minus` },
      );
  } else {
    for (let ten = 30; ten <= 100; ten += 10) {
      const face = `${ten - 9}–${ten}`;
      const label = op === '+' ? `výsledek ${ten - 9} až ${ten}` : `od ${ten - 9} až ${ten}`;
      out.push({ id: `math:${op}~${ten}`, face, caption: '', label });
    }
  }
  return out;
}

/**
 * The math pages: addition and subtraction to 10, to 20 when the grade's
 * games reach past 10 (`max`, the largest number its settings offer by
 * default) and to 100 past 20; a range the grade does not reach shows once
 * something of it was played (a child who set a larger number).
 */
export function mathPages(max: number, played: ReadonlySet<string> = new Set()): AlbumPageDef[] {
  const bands: MathBand[] = [10, 20, 100];
  const playedBands = new Set([...played].filter((id) => id.startsWith('math:')).map(mathBand));
  const shown = bands.filter((b, i) => i === 0 || max > bands[i - 1] || playedBands.has(b));
  return shown.flatMap((band) =>
    OPS.map(({ op, slug, name, icon }) => ({
      id: `math-${slug}-${band}`,
      subject: 'math' as const,
      title: `${name} do ${band}`,
      icon,
      stickers: mathStickers(op, band),
    })),
  );
}

/** Clock names and icons as `KIND_NAMES` and `KIND_ICONS` have them (album.test.ts). */
export const CLOCK_PAGES = {
  digital: { title: 'Digitální hodiny', icon: 'clock-digital' },
  analog: { title: 'Ručičkové hodiny', icon: 'clock-analog' },
} as const;

const TIME_FACES: Record<(typeof CLOCK_TIME_KINDS)[number], string> = {
  hour: 'celá',
  half: 'půl',
  quarter: 'čtvrt',
  five: 'minuty',
};
const TASK_CAPTIONS: Record<(typeof CLOCK_TASKS)[number], string> = {
  'to-clock': 'nastavím',
  'to-words': 'přečtu',
};

/** A page per clock the grade has: each task (set the clock, read it) by kind of time. */
export function clockPages(variants: readonly string[]): AlbumPageDef[] {
  return variants
    .filter((v): v is keyof typeof CLOCK_PAGES => v in CLOCK_PAGES)
    .map((v) => ({
      id: `world-${v}`,
      subject: 'world' as const,
      ...CLOCK_PAGES[v],
      stickers: CLOCK_TASKS.flatMap((task) =>
        CLOCK_TIME_KINDS.map((kind) => ({
          id: `clock:${v}:${task}:${kind}`,
          face: TIME_FACES[kind],
          caption: TASK_CAPTIONS[task],
          label: `${TIME_FACES[kind]}, ${TASK_CAPTIONS[task]}`,
        })),
      ),
    }));
}

// ---------------------------------------------------------------- states

/** The played items of each sticker. */
export function stickerItems(progress: Pick<ProgressFile, 'items'>): Map<string, ItemProgress[]> {
  const out = new Map<string, ItemProgress[]>();
  for (const [key, item] of Object.entries(progress.items)) {
    if (item.l === 0) continue;
    const id = stickerOf(key);
    if (!id) continue;
    const list = out.get(id);
    if (list) list.push(item);
    else out.set(id, [item]);
  }
  return out;
}

/** A sticker's state from its played items. */
export function stickerState(
  items: readonly ItemProgress[] | undefined,
  now: number,
): { state: StickerState; brave: boolean } {
  if (!items || items.length === 0) return { state: 'new', brave: false };
  const earned = items.some((i) => i.s === 2 || i.s === 3 || i.l === MAX_LEVEL);
  if (!earned) return { state: 'learning', brave: false };
  const allKnown = items.every((i) => effectiveLevel(i, now) >= MAX_LEVEL);
  return { state: allKnown ? 'known' : 'due', brave: items.some((i) => i.s === 3) };
}

/** The pages with their stickers' states and counts. */
export function albumPages(
  progress: Pick<ProgressFile, 'items'>,
  defs: readonly AlbumPageDef[],
  now: number,
): AlbumPage[] {
  const items = stickerItems(progress);
  return defs.map((def) => {
    const stickers = def.stickers.map((s) => ({ ...s, ...stickerState(items.get(s.id), now) }));
    return {
      ...def,
      stickers,
      earned: stickers.filter(isEarned).length,
      total: stickers.length,
    };
  });
}

/** The album tile's "42 nálepek, 3 🦁": stickers reached and Odvážlivci, each sticker once. */
export function albumSummary(pages: readonly AlbumPage[]): { earned: number; brave: number } {
  const earned = new Set<string>();
  const brave = new Set<string>();
  for (const s of pages.flatMap((p) => p.stickers)) {
    if (isEarned(s)) earned.add(s.id);
    if (s.brave) brave.add(s.id);
  }
  return { earned: earned.size, brave: brave.size };
}

// ---------------------------------------------------------------- "Něco nového"

export interface NewOffer {
  /** The grade's games, in its menu order (subjects in order). */
  games: readonly { subject: ProgressSubject; slug: string }[];
  /** The grade's English units, in content order. */
  units: readonly { id: string; words: readonly string[] }[];
  /** Whether an English game can be played with a unit's words (its `minWords`). */
  canPlay?: (slug: string, unit: string) => boolean;
}

export type Suggestion =
  | { kind: 'game'; subject: ProgressSubject; slug: string; unit?: string }
  | { kind: 'unit'; id: string; fresh: boolean };

/**
 * Games of the practice page and the garden's watering and weeding rounds
 * (F6b) are recorded as their game with these variants; they do not count
 * as played.
 */
const NOT_PLAYED: ReadonlySet<string> = new Set(['practice', 'garden']);
const notPlayed = (variant: string | undefined) =>
  variant !== undefined && (NOT_PLAYED.has(variant) || variant.startsWith('garden-weed-'));

/**
 * The games played in the grade: a best result (not practice), English Learn
 * by a Learn game in the grade or a practised word of its units.
 */
function playedGames(progress: GradeProgress, units: NewOffer['units']): Set<string> {
  const out = new Set<string>();
  for (const key of Object.keys(progress.best)) {
    const [subject, game, variant] = key.split(':');
    if (!notPlayed(variant)) out.add(`${subject}:${game}`);
  }
  // Learn has no result: its words are practised (as in Pexeso), or it is among the last games.
  const words = new Set(units.flatMap((u) => u.words));
  const learnt =
    progress.recent.some((g) => g.g === 'english:learn') ||
    Object.entries(progress.items).some(
      ([k, i]) => k.startsWith('en:') && words.has(k.split(':')[1]) && (i.p ?? 0) > 0,
    );
  if (learnt) out.add('english:learn');
  return out;
}

/** Whether something of a unit was played (a word answered or practised, a game in it). */
function unitPlayed(
  progress: Pick<GradeProgress, 'items' | 'best'>,
  unit: NewOffer['units'][number],
): boolean {
  const words = new Set(unit.words);
  if (
    Object.keys(progress.best).some((k) => k.startsWith('english:') && k.split(':')[2] === unit.id)
  )
    return true;
  return Object.entries(progress.items).some(([k, i]) => {
    if (!k.startsWith('en:') || !words.has(k.split(':')[1])) return false;
    return i.l > 0 || (i.p ?? 0) > 0;
  });
}

/**
 * "✨ Něco nového" (A12): a game of the grade never played (in menu order;
 * an English one in the first unit played, else the first unit), else the
 * first unit not played yet, else the played unit with the smallest share of
 * words known (not all known). Null when there is nothing sensible: every
 * game played and every unit known.
 */
export function suggestNew(
  progress: GradeProgress,
  offer: NewOffer,
  now: number,
): Suggestion | null {
  const played = playedGames(progress, offer.units);
  const playedUnits = offer.units.filter((u) => unitPlayed(progress, u));
  const home = playedUnits[0] ?? offer.units[0];
  for (const g of offer.games) {
    if (played.has(`${g.subject}:${g.slug}`)) continue;
    if (g.subject !== 'english') return { kind: 'game', subject: g.subject, slug: g.slug };
    if (home && (offer.canPlay?.(g.slug, home.id) ?? true))
      return { kind: 'game', subject: 'english', slug: g.slug, unit: home.id };
  }
  const fresh = offer.units.find((u) => !playedUnits.includes(u));
  if (fresh) return { kind: 'unit', id: fresh.id, fresh: true };
  let least: { id: string; share: number } | null = null;
  for (const u of playedUnits) {
    const { known, total } = unitKnown(progress, u.words, now);
    if (total === 0 || known >= total) continue;
    const share = known / total;
    if (!least || share < least.share) least = { id: u.id, share };
  }
  return least && { kind: 'unit', id: least.id, fresh: false };
}

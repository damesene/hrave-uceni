/**
 * "Kolik je hodin?" (Prvouka): times in Czech words, the rounds of a game, and
 * the geometry of the analog dial. Pure functions; randomness is injected.
 */
import type { CLOCK_KINDS } from '#lib/curriculum/games.js';
import type { Random } from '#lib/utils.js';

/** `digital` shows 13:15 and names the part of the day (ráno ... v noci); `analog` is a dial (hours 1–12). */
export type ClockKind = (typeof CLOCK_KINDS)[number];

/** `to-clock`: the time is given in words, the child sets the clock; `to-words`: the other way. */
export type ClockTask = 'to-clock' | 'to-words';
/** The setting: one task for the whole game, or each round picked at random. */
export type ClockDirection = ClockTask | 'mixed';
/** Minutes between the times a game asks: whole hours, half hours, quarters, five minutes. */
export type ClockPrecision = 60 | 30 | 15 | 5;

/** A time of day. Digital: hours 0–23; analog: hours 1–12. */
export interface ClockTime {
  hours: number;
  minutes: number;
}

/** The two parts of a typed time: the hours and the minutes. */
export type Field = 'hours' | 'minutes';
/** A part of an answer that can be wrong: hours, minutes, or the part of the day (digital). */
export type ClockPart = Field | 'part';

export interface ClockRound {
  time: ClockTime;
  task: ClockTask;
}

const mod = (n: number, m: number): number => ((n % m) + m) % m;

// --- Words ---

/** Czech noun forms after a number: [1, 2–4, other] ("1 hodina", "2 hodiny", "5 hodin"). */
export type NounForms = readonly [one: string, few: string, many: string];

export const HOUR_FORMS: NounForms = ['hodina', 'hodiny', 'hodin'];
export const MINUTE_FORMS: NounForms = ['minuta', 'minuty', 'minut'];

/**
 * The noun form after `n`: 1 → one, 2 to 4 → few, anything else (0, 5, 21, ...) → many.
 * A compound number ending in 1 to 4 (21, 32, ...) takes the many form ("21 minut"),
 * which Czech accepts but which reads oddly beside "dvacet jedna"; rounds never ask such
 * minutes, because every precision is a multiple of 5 (`roundMinutes`, tested).
 */
export function czechPlural(n: number, forms: NounForms): string {
  if (n === 1) return forms[0];
  if (n >= 2 && n <= 4) return forms[1];
  return forms[2];
}

/** The hour as said in words, 1–12 (13 → 1, 12 stays 12). */
export const twelveHour = (hours: number): number => mod(hours, 12) || 12;

/** The parts of the day a digital time names, in the order of the day (and of the buttons). */
export const DAY_PARTS = ['morning', 'forenoon', 'afternoon', 'evening', 'night'] as const;
export type DayPart = (typeof DAY_PARTS)[number];

/**
 * Each part's word, icon (after the words) and key (its first letter):
 * ráno 5:00–8:55, dopoledne 9:00–11:55, odpoledne 12:00–17:55,
 * večer 18:00–21:55, v noci 22:00–4:55.
 */
export const DAY_PART_INFO: Record<DayPart, { word: string; icon: string; key: string }> = {
  morning: { word: 'ráno', icon: '🐓', key: 'r' },
  forenoon: { word: 'dopoledne', icon: '🎒', key: 'd' },
  afternoon: { word: 'odpoledne', icon: '🛝', key: 'o' },
  evening: { word: 'večer', icon: '🌙', key: 'v' },
  night: { word: 'v noci', icon: '😴', key: 'n' },
};

/** The part of the day of an hour 0–23. */
export function dayPart(hours: number): DayPart {
  const h = mod(hours, 24);
  if (h >= 5 && h < 9) return 'morning';
  if (h >= 9 && h < 12) return 'forenoon';
  if (h >= 12 && h < 18) return 'afternoon';
  if (h >= 18 && h < 22) return 'evening';
  return 'night';
}

function wordsOf(time: ClockTime, kind: ClockKind, num: (n: number) => string): string {
  const h = twelveHour(time.hours);
  const parts = [`${num(h)} ${czechPlural(h, HOUR_FORMS)}`];
  if (time.minutes > 0)
    parts.push(`${num(time.minutes)} ${czechPlural(time.minutes, MINUTE_FORMS)}`);
  if (kind === 'digital') parts.push(DAY_PART_INFO[dayPart(time.hours)].word);
  return parts.join(' ');
}

/**
 * The time in words with digits: "1 hodina 30 minut odpoledne", "3 hodiny"
 * (never "0 minut"). Only digital times name the part of the day; its icon is
 * shown after the words by the game, never spoken.
 */
export const timeInWords = (time: ClockTime, kind: ClockKind): string =>
  wordsOf(time, kind, String);

const UNITS = [
  'nula',
  'jedna',
  'dvě',
  'tři',
  'čtyři',
  'pět',
  'šest',
  'sedm',
  'osm',
  'devět',
  'deset',
  'jedenáct',
  'dvanáct',
  'třináct',
  'čtrnáct',
  'patnáct',
  'šestnáct',
  'sedmnáct',
  'osmnáct',
  'devatenáct',
];
const TENS = ['', '', 'dvacet', 'třicet', 'čtyřicet', 'padesát'];

/** 0–59 in Czech words, in the feminine (hodina, minuta): "jedna", "dvě", "dvacet pět". */
export function czechNumber(n: number): string {
  if (n < 20) return UNITS[n];
  const unit = n % 10;
  return unit ? `${TENS[Math.floor(n / 10)]} ${UNITS[unit]}` : TENS[n / 10];
}

/** What the voice says: the time in words with the numbers spelled out ("jedna hodina třicet minut"). */
export const spokenTime = (time: ClockTime, kind: ClockKind): string =>
  wordsOf(time, kind, czechNumber);

/** A digital clock's text: "13:05", "9:30". */
export const formatDigital = (time: ClockTime): string =>
  `${time.hours}:${String(time.minutes).padStart(2, '0')}`;

// --- Rounds ---

/** Hours a round may ask: every hour 0–23 on a digital clock (the part of the day tells them apart), 1–12 on a dial. */
export function roundHours(kind: ClockKind): number[] {
  if (kind === 'digital') return Array.from({ length: 24 }, (_, i) => i);
  return Array.from({ length: 12 }, (_, i) => i + 1);
}

/** Minutes a round may ask: multiples of the precision. */
export const roundMinutes = (precision: ClockPrecision): number[] =>
  Array.from({ length: 60 / precision }, (_, i) => i * precision);

export interface ClockRoundOptions {
  count: number;
  kind: ClockKind;
  precision: ClockPrecision;
  direction: ClockDirection;
}

/**
 * The rounds of a game: times on the precision's grid, never the same time
 * twice in a row; with `mixed` each round's task is drawn at random.
 */
export function clockRounds(options: ClockRoundOptions, random: Random): ClockRound[] {
  const { count, kind, precision, direction } = options;
  const minutes = roundMinutes(precision);
  const times = roundHours(kind).flatMap((hours) => minutes.map((m) => ({ hours, minutes: m })));
  const rounds: ClockRound[] = [];
  let previous = -1;
  for (let i = 0; i < count; i++) {
    // Draw from the times other than the previous one: skip over its index.
    let index = Math.floor(random() * (previous < 0 ? times.length : times.length - 1));
    if (previous >= 0 && index >= previous) index++;
    previous = index;
    const task: ClockTask =
      direction === 'mixed' ? (random() < 0.5 ? 'to-clock' : 'to-words') : direction;
    rounds.push({ time: times[index], task });
  }
  return rounds;
}

// --- Answers ---

/**
 * The wrong parts of a digital clock set by typing: hours as typed (a leading
 * zero is optional, "9" or "09"), minutes always two digits. Empty when right.
 */
export function digitalMistakes(time: ClockTime, hours: string, minutes: string): Field[] {
  const wrong: Field[] = [];
  if (hours === '' || Number(hours) !== time.hours) wrong.push('hours');
  if (minutes.length !== 2 || Number(minutes) !== time.minutes) wrong.push('minutes');
  return wrong;
}

export const isDigitalAnswer = (time: ClockTime, hours: string, minutes: string): boolean =>
  digitalMistakes(time, hours, minutes).length === 0;

/** The wrong hands of a dial set by the child (hour 1–12). Empty when right. */
export function analogMistakes(time: ClockTime, hours: number, minutes: number): Field[] {
  const wrong: Field[] = [];
  if (twelveHour(time.hours) !== hours) wrong.push('hours');
  if (time.minutes !== minutes) wrong.push('minutes');
  return wrong;
}

export const isAnalogAnswer = (time: ClockTime, hours: number, minutes: number): boolean =>
  analogMistakes(time, hours, minutes).length === 0;

export interface WordsAnswer {
  hours: string;
  minutes: string;
  /** Digital only; analog ignores it. */
  part: DayPart | null;
}

/**
 * The wrong parts of the time written as words: hours 1–12 as said; minutes
 * empty or 0 for a whole hour; digital also needs the right part of the day
 * (hours 1–12 and the part name one time: "12 hodin v noci" is 0:00).
 */
export function wordsMistakes(time: ClockTime, kind: ClockKind, answer: WordsAnswer): ClockPart[] {
  const wrong: ClockPart[] = [];
  if (answer.hours === '' || Number(answer.hours) !== twelveHour(time.hours)) wrong.push('hours');
  if (Number(answer.minutes || '0') !== time.minutes) wrong.push('minutes');
  if (kind === 'digital' && answer.part !== dayPart(time.hours)) wrong.push('part');
  return wrong;
}

export const isWordsAnswer = (time: ClockTime, kind: ClockKind, answer: WordsAnswer): boolean =>
  wordsMistakes(time, kind, answer).length === 0;

/** A typed field after one more digit; at most `maxLength` digits. */
export const typeDigit = (value: string, digit: number, maxLength = 2): string =>
  value.length >= maxLength ? value : value + String(digit);

/** Whether no further digit can keep the field at most `max` ("3" of hours to 23 is complete). */
export const isComplete = (value: string, max: number): boolean =>
  value.length >= String(max).length || (value !== '' && Number(value) * 10 > max);

// --- Dial geometry ---

/** Where the hour hand points, in degrees clockwise from 12: between hours as the minutes pass. */
export const hourAngle = (time: ClockTime): number => mod(time.hours, 12) * 30 + time.minutes * 0.5;

export const minuteAngle = (minutes: number): number => minutes * 6;

/** The angle of a point seen from the centre (screen coordinates: y grows down), 0 at 12. */
export function pointAngle(dx: number, dy: number): number {
  return mod((Math.atan2(dx, -dy) * 180) / Math.PI, 360);
}

/** A point at `angle` degrees and distance `r` from the centre (screen coordinates). */
export function polar(angle: number, r: number): { x: number; y: number } {
  const rad = (angle * Math.PI) / 180;
  return { x: r * Math.sin(rad), y: -r * Math.cos(rad) };
}

/** The shortest way round the dial between two angles, in degrees (0–180). */
const angleGap = (a: number, b: number): number => {
  const d = mod(a - b, 360);
  return Math.min(d, 360 - d);
};

/**
 * The whole hour (1–12) the hour handle points at. With these minutes the hand
 * of hour h is drawn between h·30 (the numeral) and h·30 + minutes·0.5; the hour
 * whose span is nearest `angle` wins, so pointing at a numeral always gives that
 * hour, whatever the minutes, and so does pointing anywhere along its hand.
 */
export function snapHour(angle: number, minutes: number): number {
  let best = 12;
  let bestGap = Infinity;
  for (let h = 1; h <= 12; h++) {
    const start = mod(h * 30, 360);
    const into = mod(angle - start, 360);
    const gap =
      into <= minutes * 0.5
        ? 0
        : Math.min(angleGap(angle, start), angleGap(angle, start + minutes * 0.5));
    if (gap < bestGap) {
      best = h;
      bestGap = gap;
    }
  }
  return best;
}

/**
 * The minute hand always moves by 5 minutes (dragging, +/- and the arrow keys),
 * whatever the precision: the precision only decides which times the rounds ask.
 */
export const MINUTE_STEP = 5;

/** The minute on the 5-minute grid closest to `angle`. */
export const snapMinutes = (angle: number): number =>
  mod(Math.round(angle / (MINUTE_STEP * 6)) * MINUTE_STEP, 60);

/** An hour 1–12 moved by `delta`, round the dial. */
export const stepHour = (hours: number, delta: number): number => mod(hours - 1 + delta, 12) + 1;

/** Minutes moved by `delta` steps of 5 minutes, round the dial; the hour stays. */
export const stepMinutes = (minutes: number, delta: number): number =>
  snapMinutes(minuteAngle(minutes + delta * MINUTE_STEP));

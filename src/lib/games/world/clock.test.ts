import { describe, expect, it } from 'vitest';
import { seededRandom } from '../../../../tests/helpers/random.js';
import { SUBJECT_SETTINGS } from '#lib/curriculum/settings.js';
import {
  analogMistakes,
  clockRounds,
  digitalMistakes,
  czechNumber,
  czechPlural,
  dayPart,
  DAY_PART_INFO,
  DAY_PARTS,
  formatDigital,
  HOUR_FORMS,
  hourAngle,
  isAnalogAnswer,
  isComplete,
  isDigitalAnswer,
  isField,
  isSchoolAnswer,
  isWordsAnswer,
  MINUTE_FORMS,
  minuteAngle,
  pointAngle,
  polar,
  roundHours,
  roundMinutes,
  SCHOOL_FORM_INFO,
  SCHOOL_FORMS,
  schoolForm,
  schoolHour,
  schoolMistakes,
  snapHour,
  snapMinutes,
  spokenTime,
  stepHour,
  stepMinutes,
  timeInWords,
  twelveHour,
  typeDigit,
  usesSchoolForm,
  wordsMistakes,
  type ClockPrecision,
} from './clock.js';

const at = (hours: number, minutes = 0) => ({ hours, minutes });

describe('Czech words', () => {
  it('use the noun form of the number', () => {
    const hours = [0, 1, 2, 3, 4, 5, 11, 12, 21, 22].map((n) => czechPlural(n, HOUR_FORMS));
    expect(hours).toEqual([
      'hodin',
      'hodina',
      'hodiny',
      'hodiny',
      'hodiny',
      'hodin',
      'hodin',
      'hodin',
      'hodin',
      'hodin',
    ]);
    expect([1, 2, 4, 5, 15, 30].map((n) => czechPlural(n, MINUTE_FORMS))).toEqual([
      'minuta',
      'minuty',
      'minuty',
      'minut',
      'minut',
      'minut',
    ]);
  });

  it('say a digital time with the part of the day, hours 1 to 12', () => {
    expect(timeInWords(at(7, 15), 'digital')).toBe('7 hodin 15 minut ráno');
    expect(timeInWords(at(13, 30), 'digital')).toBe('1 hodina 30 minut odpoledne');
    expect(timeInWords(at(12, 30), 'digital')).toBe('12 hodin 30 minut odpoledne');
    expect(timeInWords(at(10, 15), 'digital')).toBe('10 hodin 15 minut dopoledne');
    expect(timeInWords(at(17, 5), 'digital')).toBe('5 hodin 5 minut odpoledne');
    expect(timeInWords(at(20, 45), 'digital')).toBe('8 hodin 45 minut večer');
    expect(timeInWords(at(23), 'digital')).toBe('11 hodin v noci');
    expect(timeInWords(at(0), 'digital')).toBe('12 hodin v noci');
    expect(timeInWords(at(2, 30), 'digital')).toBe('2 hodiny 30 minut v noci');
  });

  it('say a whole hour without minutes, and analog times without the part of the day', () => {
    expect(timeInWords(at(15), 'digital')).toBe('3 hodiny odpoledne');
    expect(timeInWords(at(3), 'analog')).toBe('3 hodiny');
    expect(timeInWords(at(12, 30), 'analog')).toBe('12 hodin 30 minut');
    expect(timeInWords(at(1), 'analog')).toBe('1 hodina');
  });

  it('name the part of the day at every boundary', () => {
    const part = (h: number, m: number) => DAY_PART_INFO[dayPart(h)].word + ` (${h}:${m})`;
    const cases: [number, number, string][] = [
      [4, 55, 'v noci'],
      [5, 0, 'ráno'],
      [8, 55, 'ráno'],
      [9, 0, 'dopoledne'],
      [11, 55, 'dopoledne'],
      [12, 0, 'odpoledne'],
      [17, 55, 'odpoledne'],
      [18, 0, 'večer'],
      [21, 55, 'večer'],
      [22, 0, 'v noci'],
      [23, 55, 'v noci'],
      [0, 0, 'v noci'],
    ];
    for (const [h, m, word] of cases) expect(part(h, m)).toBe(`${word} (${h}:${m})`);
    // Every hour has exactly one part; hours in words and the part name one time.
    const named = new Set(Array.from({ length: 24 }, (_, h) => `${twelveHour(h)} ${dayPart(h)}`));
    expect(named.size).toBe(24);
    // The icons and keys are all different; the keys are the words' first letters.
    expect(new Set(DAY_PARTS.map((p) => DAY_PART_INFO[p].icon)).size).toBe(5);
    expect(DAY_PARTS.map((p) => DAY_PART_INFO[p].key)).toEqual(['r', 'd', 'o', 'v', 'n']);
    for (const p of DAY_PARTS)
      expect(DAY_PART_INFO[p].word.replace('v ', '').startsWith(DAY_PART_INFO[p].key)).toBe(true);
  });

  it('spell the numbers for the voice, in the feminine', () => {
    expect([0, 1, 2, 5, 12, 15, 20, 21, 22, 35, 59].map(czechNumber)).toEqual([
      'nula',
      'jedna',
      'dvě',
      'pět',
      'dvanáct',
      'patnáct',
      'dvacet',
      'dvacet jedna',
      'dvacet dvě',
      'třicet pět',
      'padesát devět',
    ]);
    expect(spokenTime(at(13, 30), 'digital')).toBe('jedna hodina třicet minut odpoledne');
    expect(spokenTime(at(2), 'analog')).toBe('dvě hodiny');
    expect(spokenTime(at(10, 45), 'digital')).toBe('deset hodin čtyřicet pět minut dopoledne');
    expect(spokenTime(at(0, 5), 'digital')).toBe('dvanáct hodin pět minut v noci');
    // The icon is never spoken.
    expect(spokenTime(at(7), 'digital')).toBe('sedm hodin ráno');
  });

  it('format a digital clock with two minute digits', () => {
    expect(formatDigital(at(13, 15))).toBe('13:15');
    expect(formatDigital(at(9, 5))).toBe('9:05');
    expect(formatDigital(at(7))).toBe('7:00');
  });

  it('say hours 1 to 12', () => {
    expect([0, 1, 11, 12, 13, 23].map(twelveHour)).toEqual([12, 1, 11, 12, 1, 11]);
  });
});

describe('school forms (čtvrt, půl, tři čtvrtě)', () => {
  // Written out here, not taken from the app, so a wrong form fails the test.
  const ACC = [
    'jednu',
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
  ];
  const ORD = [
    'jedné',
    'druhé',
    'třetí',
    'čtvrté',
    'páté',
    'šesté',
    'sedmé',
    'osmé',
    'deváté',
    'desáté',
    'jedenácté',
    'dvanácté',
  ];
  const NUM = [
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
  ];
  const noun = (h: number) => (h === 1 ? 'hodina' : h <= 4 ? 'hodiny' : 'hodin');

  it('write and say all 12 hours in all four forms, the next hour after čtvrt, půl, tři čtvrtě', () => {
    for (let h = 1; h <= 12; h++) {
      const next = (h % 12) + 1;
      const shown = (m: number) => timeInWords(at(h, m), 'analog', 'quarters');
      const said = (m: number) => spokenTime(at(h, m), 'analog', 'quarters');
      expect(shown(0)).toBe(`${h} ${noun(h)}`);
      expect(shown(15)).toBe(`čtvrt na ${next}`);
      expect(shown(30)).toBe(`půl ${next}`);
      expect(shown(45)).toBe(`tři čtvrtě na ${next}`);
      expect(said(0)).toBe(`${NUM[h - 1]} ${noun(h)}`);
      expect(said(15)).toBe(`čtvrt na ${ACC[next - 1]}`);
      expect(said(30)).toBe(`půl ${ORD[next - 1]}`);
      expect(said(45)).toBe(`tři čtvrtě na ${ACC[next - 1]}`);
    }
  });

  it('the examples: 7:15, 7:30, 7:45, the next hour of 12 is 1, 11:30 is půl 12', () => {
    const shown = (h: number, m: number) => timeInWords(at(h, m), 'analog', 'quarters');
    const said = (h: number, m: number) => spokenTime(at(h, m), 'analog', 'quarters');
    expect(shown(7, 15)).toBe('čtvrt na 8');
    expect(said(7, 15)).toBe('čtvrt na osm');
    expect(shown(7, 30)).toBe('půl 8');
    expect(said(7, 30)).toBe('půl osmé');
    expect(shown(7, 45)).toBe('tři čtvrtě na 8');
    expect(said(7, 45)).toBe('tři čtvrtě na osm');
    expect(shown(5, 0)).toBe('5 hodin');
    expect(said(5, 0)).toBe('pět hodin');
    expect(shown(12, 15)).toBe('čtvrt na 1');
    expect(said(12, 15)).toBe('čtvrt na jednu');
    expect(said(12, 30)).toBe('půl jedné');
    expect(shown(11, 30)).toBe('půl 12');
    expect(said(11, 30)).toBe('půl dvanácté');
  });

  it('keep hours and minutes off the quarters, at every precision', () => {
    expect(timeInWords(at(7, 20), 'analog', 'quarters')).toBe('7 hodin 20 minut');
    expect(timeInWords(at(7, 5), 'digital', 'quarters')).toBe('7 hodin 5 minut ráno');
    expect(spokenTime(at(7, 50), 'analog', 'quarters')).toBe('sedm hodin padesát minut');
    for (const m of roundMinutes(5))
      expect(usesSchoolForm(at(7, m), 'quarters')).toBe([0, 15, 30, 45].includes(m));
    // Hours and minutes everywhere without school forms.
    expect(timeInWords(at(7, 15), 'analog', 'minutes')).toBe('7 hodin 15 minut');
    expect(timeInWords(at(7, 15), 'analog')).toBe('7 hodin 15 minut');
    expect(usesSchoolForm(at(7, 15), 'minutes')).toBe(false);
  });

  it('name the part of the day of the time itself, not of the hour said', () => {
    const shown = (h: number, m: number) => timeInWords(at(h, m), 'digital', 'quarters');
    expect(shown(7, 45)).toBe('tři čtvrtě na 8 ráno');
    expect(shown(11, 45)).toBe('tři čtvrtě na 12 dopoledne');
    expect(shown(23, 30)).toBe('půl 12 v noci');
    expect(shown(0, 15)).toBe('čtvrt na 1 v noci');
    expect(shown(0, 0)).toBe('12 hodin v noci');
    // 4:45 is still night, 8:45 still morning, 17:45 afternoon, 21:30 evening.
    expect(shown(4, 45)).toBe('tři čtvrtě na 5 v noci');
    expect(shown(8, 45)).toBe('tři čtvrtě na 9 ráno');
    expect(shown(17, 45)).toBe('tři čtvrtě na 6 odpoledne');
    expect(shown(21, 30)).toBe('půl 10 večer');
    expect(shown(21, 45)).toBe('tři čtvrtě na 10 večer');
    expect(shown(12, 15)).toBe('čtvrt na 1 odpoledne');
    expect(shown(11, 30)).toBe('půl 12 dopoledne');
    expect(spokenTime(at(23, 45), 'digital', 'quarters')).toBe('tři čtvrtě na dvanáct v noci');
  });

  it('know the form of the minutes and the hour each form names', () => {
    expect([0, 15, 30, 45, 20, 5].map(schoolForm)).toEqual([
      'whole',
      'quarter',
      'half',
      'three-quarters',
      null,
      null,
    ]);
    expect(schoolHour(7, 'whole')).toBe(7);
    expect(schoolHour(19, 'half')).toBe(8);
    expect(schoolHour(12, 'quarter')).toBe(1);
    expect(schoolHour(23, 'three-quarters')).toBe(12);
    expect(schoolHour(0, 'whole')).toBe(12);
    expect(schoolHour(0, 'quarter')).toBe(1);
    // Keys: none of a part of the day (R, D, O, V, N), all different.
    const keys = SCHOOL_FORMS.map((f) => SCHOOL_FORM_INFO[f].key);
    expect(keys).toEqual(['c', 't', 'p', 'h']);
    for (const p of DAY_PARTS) expect(keys).not.toContain(DAY_PART_INFO[p].key);
  });

  it('take the form and the hour said; mark the wrong ones without the right values', () => {
    const am = at(7, 30);
    expect(schoolMistakes(am, 'analog', { form: 'half', hours: '8', part: null })).toEqual([]);
    expect(isSchoolAnswer(am, 'analog', { form: 'half', hours: '8', part: null })).toBe(true);
    expect(isSchoolAnswer(am, 'analog', { form: 'half', hours: '08', part: null })).toBe(true);
    // The hour on the clock, not the hour said.
    expect(schoolMistakes(am, 'analog', { form: 'half', hours: '7', part: null })).toEqual([
      'hours',
    ]);
    expect(schoolMistakes(am, 'analog', { form: 'quarter', hours: '8', part: null })).toEqual([
      'form',
    ]);
    expect(schoolMistakes(am, 'analog', { form: 'whole', hours: '7', part: null })).toEqual([
      'form',
      'hours',
    ]);
    expect(schoolMistakes(am, 'analog', { form: null, hours: '', part: null })).toEqual([
      'form',
      'hours',
    ]);
    // Digital: the part of the day of the time itself (7:30 is ráno).
    expect(schoolMistakes(am, 'digital', { form: 'half', hours: '8', part: 'morning' })).toEqual(
      [],
    );
    expect(schoolMistakes(am, 'digital', { form: 'half', hours: '8', part: 'evening' })).toEqual([
      'part',
    ]);
    expect(
      schoolMistakes(at(19, 30), 'digital', { form: 'half', hours: '8', part: 'evening' }),
    ).toEqual([]);
    expect(
      schoolMistakes(at(19, 30), 'digital', { form: 'half', hours: '20', part: 'evening' }),
    ).toEqual(['hours']);
    // 4:45 is night, the hour said 5; 11:45 dopoledne, the hour said 12; 0:15 night, 1.
    expect(
      isSchoolAnswer(at(4, 45), 'digital', { form: 'three-quarters', hours: '5', part: 'night' }),
    ).toBe(true);
    expect(
      schoolMistakes(at(4, 45), 'digital', { form: 'three-quarters', hours: '5', part: 'morning' }),
    ).toEqual(['part']);
    expect(
      isSchoolAnswer(at(11, 45), 'digital', {
        form: 'three-quarters',
        hours: '12',
        part: 'forenoon',
      }),
    ).toBe(true);
    expect(
      isSchoolAnswer(at(0, 15), 'digital', { form: 'quarter', hours: '1', part: 'night' }),
    ).toBe(true);
    expect(isSchoolAnswer(at(0, 0), 'digital', { form: 'whole', hours: '12', part: 'night' })).toBe(
      true,
    );
    expect(isSchoolAnswer(at(12, 0), 'analog', { form: 'whole', hours: '12', part: null })).toBe(
      true,
    );
    // Off the quarters there is no school form to check.
    expect(() =>
      schoolMistakes(at(7, 20), 'analog', { form: 'whole', hours: '7', part: null }),
    ).toThrow();
    expect(['hours', 'minutes', 'part', 'form'].map((p) => isField(p as never))).toEqual([
      true,
      true,
      false,
      false,
    ]);
  });
});

describe('rounds', () => {
  it('never ask compound minutes ending in 1 to 4 (their noun form is mixed)', () => {
    // "21 minut" / "dvacet jedna minuta": every precision is a multiple of 5, so rounds avoid them.
    const precisions: readonly ClockPrecision[] =
      SUBJECT_SETTINGS.world.settings['clock-precision'].options;
    for (const precision of precisions)
      for (const m of roundMinutes(precision))
        expect(m > 20 && m % 10 >= 1 && m % 10 <= 4).toBe(false);
  });

  const PRECISIONS: ClockPrecision[] = [60, 30, 15, 5];

  it('ask every digital hour 0 to 23, analog hours 1 to 12', () => {
    expect(roundHours('digital')).toEqual(Array.from({ length: 24 }, (_, h) => h));
    expect(roundHours('analog')).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect(roundMinutes(60)).toEqual([0]);
    expect(roundMinutes(15)).toEqual([0, 15, 30, 45]);
    expect(roundMinutes(5)).toHaveLength(12);
  });

  for (const kind of ['digital', 'analog'] as const) {
    for (const precision of PRECISIONS) {
      it(`${kind}, every ${precision} min: on the grid, never the same time twice in a row`, () => {
        for (let seed = 1; seed <= 40; seed++) {
          const rounds = clockRounds(
            { count: 20, kind, precision, direction: 'to-clock' },
            seededRandom(seed),
          );
          expect(rounds).toHaveLength(20);
          rounds.forEach(({ time, task }, i) => {
            expect(task).toBe('to-clock');
            expect(roundHours(kind)).toContain(time.hours);
            expect(time.minutes % precision).toBe(0);
            expect(time.minutes).toBeLessThan(60);
            if (i > 0) expect(time).not.toEqual(rounds[i - 1].time);
          });
        }
      });
    }
  }

  it('never repeat a time even when the random source always says the same', () => {
    for (const value of [0, 0.5, 0.999999]) {
      const rounds = clockRounds(
        { count: 6, kind: 'analog', precision: 60, direction: 'to-words' },
        () => value,
      );
      rounds.slice(1).forEach((r, i) => expect(r.time).not.toEqual(rounds[i].time));
    }
  });

  it('reach every time of the grid', () => {
    const seen = new Set(
      clockRounds(
        { count: 2000, kind: 'digital', precision: 30, direction: 'to-clock' },
        seededRandom(7),
      ).map((r) => formatDigital(r.time)),
    );
    expect(seen.size).toBe(24 * 2);
  });

  it('keep one task, or draw each round at random when mixed', () => {
    const words = clockRounds(
      { count: 10, kind: 'digital', precision: 15, direction: 'to-words' },
      seededRandom(3),
    );
    expect(new Set(words.map((r) => r.task))).toEqual(new Set(['to-words']));

    // Drawn from the random source: low values set the clock, high ones write words.
    const draws = [0.1, 0.2, 0.3, 0.9, 0.1, 0.8, 0.6, 0.4];
    let i = 0;
    const scripted = () => draws[i++ % draws.length];
    const mixed = clockRounds(
      { count: 4, kind: 'analog', precision: 60, direction: 'mixed' },
      scripted,
    );
    expect(mixed.map((r) => r.task)).toEqual(['to-clock', 'to-words', 'to-words', 'to-clock']);

    // Random, not alternating: some seeds give the same task twice in a row.
    const runs = Array.from({ length: 20 }, (_, seed) =>
      clockRounds(
        { count: 10, kind: 'digital', precision: 15, direction: 'mixed' },
        seededRandom(seed),
      ).map((r) => r.task),
    );
    expect(runs.some((tasks) => tasks.some((t, j) => j > 0 && t === tasks[j - 1]))).toBe(true);
    expect(new Set(runs.flat())).toEqual(new Set(['to-clock', 'to-words']));
  });
});

describe('answers', () => {
  it('name the wrong parts without the right values', () => {
    expect(digitalMistakes(at(13, 30), '13', '30')).toEqual([]);
    expect(digitalMistakes(at(13, 30), '14', '30')).toEqual(['hours']);
    expect(digitalMistakes(at(13, 30), '13', '3')).toEqual(['minutes']);
    expect(digitalMistakes(at(13, 30), '', '45')).toEqual(['hours', 'minutes']);
    expect(analogMistakes(at(15, 15), 3, 15)).toEqual([]);
    expect(analogMistakes(at(3, 15), 4, 15)).toEqual(['hours']);
    expect(analogMistakes(at(3, 15), 3, 20)).toEqual(['minutes']);
    const pm = at(13, 30);
    expect(wordsMistakes(pm, 'digital', { hours: '1', minutes: '30', part: 'afternoon' })).toEqual(
      [],
    );
    expect(wordsMistakes(pm, 'digital', { hours: '1', minutes: '30', part: 'evening' })).toEqual([
      'part',
    ]);
    expect(wordsMistakes(pm, 'digital', { hours: '2', minutes: '', part: 'afternoon' })).toEqual([
      'hours',
      'minutes',
    ]);
    // Analog has no part of the day.
    expect(wordsMistakes(pm, 'analog', { hours: '1', minutes: '30', part: null })).toEqual([]);
  });

  it('take a typed digital time with an optional leading zero and two minute digits', () => {
    expect(isDigitalAnswer(at(13, 30), '13', '30')).toBe(true);
    expect(isDigitalAnswer(at(9, 15), '9', '15')).toBe(true);
    expect(isDigitalAnswer(at(9, 15), '09', '15')).toBe(true);
    expect(isDigitalAnswer(at(9), '9', '00')).toBe(true);
    expect(isDigitalAnswer(at(9), '9', '0')).toBe(false);
    expect(isDigitalAnswer(at(13, 30), '1', '30')).toBe(false);
    expect(isDigitalAnswer(at(13, 30), '13', '15')).toBe(false);
    expect(isDigitalAnswer(at(13, 30), '', '30')).toBe(false);
    expect(isDigitalAnswer(at(0, 5), '0', '05')).toBe(true);
    expect(isDigitalAnswer(at(0, 5), '00', '05')).toBe(true);
  });

  it('take a dial set to the hour as said', () => {
    expect(isAnalogAnswer(at(3, 15), 3, 15)).toBe(true);
    expect(isAnalogAnswer(at(12), 12, 0)).toBe(true);
    expect(isAnalogAnswer(at(3, 15), 3, 30)).toBe(false);
    expect(isAnalogAnswer(at(3, 15), 4, 15)).toBe(false);
  });

  it('take the time in words: hour as said, empty or 0 minutes on a whole hour, the right part of the day', () => {
    const pm = at(13, 30);
    expect(isWordsAnswer(pm, 'digital', { hours: '1', minutes: '30', part: 'afternoon' })).toBe(
      true,
    );
    expect(isWordsAnswer(pm, 'digital', { hours: '1', minutes: '30', part: 'forenoon' })).toBe(
      false,
    );
    expect(isWordsAnswer(pm, 'digital', { hours: '1', minutes: '30', part: null })).toBe(false);
    expect(isWordsAnswer(pm, 'digital', { hours: '13', minutes: '30', part: 'afternoon' })).toBe(
      false,
    );
    expect(isWordsAnswer(pm, 'digital', { hours: '1', minutes: '', part: 'afternoon' })).toBe(
      false,
    );
    const whole = at(3);
    expect(isWordsAnswer(whole, 'analog', { hours: '3', minutes: '', part: null })).toBe(true);
    expect(isWordsAnswer(whole, 'analog', { hours: '3', minutes: '0', part: null })).toBe(true);
    expect(isWordsAnswer(whole, 'analog', { hours: '03', minutes: '00', part: null })).toBe(true);
    expect(isWordsAnswer(whole, 'analog', { hours: '', minutes: '', part: null })).toBe(false);
    expect(isWordsAnswer(at(12, 45), 'analog', { hours: '12', minutes: '45', part: null })).toBe(
      true,
    );
    // Midnight is "12 hodin v noci", noon "12 hodin odpoledne".
    expect(isWordsAnswer(at(0), 'digital', { hours: '12', minutes: '', part: 'night' })).toBe(true);
    expect(isWordsAnswer(at(12), 'digital', { hours: '12', minutes: '', part: 'night' })).toBe(
      false,
    );
    expect(isWordsAnswer(at(12), 'digital', { hours: '12', minutes: '', part: 'afternoon' })).toBe(
      true,
    );
  });

  it('type at most two digits and know when a field is full', () => {
    expect(typeDigit('', 1)).toBe('1');
    expect(typeDigit('1', 3)).toBe('13');
    expect(typeDigit('13', 4)).toBe('13');
    // Hours to 23: "1" and "2" may go on, "3" cannot.
    expect(['', '0', '1', '2', '3', '9', '13'].map((v) => isComplete(v, 23))).toEqual([
      false,
      false,
      false,
      false,
      true,
      true,
      true,
    ]);
    // Hours in words to 12: only "1" (or "0") may go on.
    expect(['1', '2', '0'].map((v) => isComplete(v, 12))).toEqual([false, true, false]);
  });
});

describe('dial geometry', () => {
  it('turns the hour hand with the minutes, like a real clock, when it follows them', () => {
    expect(hourAngle(at(3), true)).toBe(90);
    expect(hourAngle(at(3, 30), true)).toBe(105);
    expect(hourAngle(at(15, 30), true)).toBe(105);
    expect(hourAngle(at(12, 45), true)).toBe(22.5);
    expect(minuteAngle(15)).toBe(90);
    expect(minuteAngle(45)).toBe(270);
  });

  it('points the hour hand exactly at the numeral when it does not follow the minutes', () => {
    for (let h = 0; h < 24; h++)
      for (const m of [0, 5, 15, 30, 45, 55])
        expect(hourAngle(at(h, m), false)).toBe((h % 12) * 30);
    expect(hourAngle(at(12, 45), false)).toBe(0);
    expect(hourAngle(at(3, 30), false)).toBe(90);
  });

  it('snaps the hour to the nearest numeral when the hand does not follow, whatever the minutes', () => {
    for (const minutes of [0, 15, 30, 45, 55])
      for (let h = 1; h <= 12; h++) {
        expect(snapHour(h * 30, minutes, false)).toBe(h);
        // Up to just under half way to the next numeral, either side.
        expect(snapHour(h * 30 + 14, minutes, false)).toBe(h);
        expect(snapHour(h * 30 - 14, minutes, false)).toBe(h);
      }
    // Where a following hand of 3:45 would be drawn (112.5°), a pinned one is nearer 4.
    expect(snapHour(112.5, 45, false)).toBe(4);
    expect(snapHour(112.5, 45, true)).toBe(3);
    expect(snapHour(20, 55, false)).toBe(1);
    expect(snapHour(20, 55, true)).toBe(12);
    expect(snapHour(359, 50, false)).toBe(12);
  });

  it('measures angles clockwise from 12 with y pointing down', () => {
    expect(pointAngle(0, -10)).toBe(0);
    expect(pointAngle(10, 0)).toBe(90);
    expect(pointAngle(0, 10)).toBe(180);
    expect(pointAngle(-10, 0)).toBe(270);
    expect(pointAngle(10, -10)).toBeCloseTo(45);
    const p = polar(90, 100);
    expect(p.x).toBeCloseTo(100);
    expect(p.y).toBeCloseTo(0);
    for (const angle of [0, 30, 135, 359]) {
      const { x, y } = polar(angle, 50);
      expect(pointAngle(x, y)).toBeCloseTo(angle);
    }
  });

  it('snaps the hour to the hour whose drawn hand is nearest, minutes included', () => {
    expect(snapHour(0, 0, true)).toBe(12);
    expect(snapHour(14, 0, true)).toBe(12);
    expect(snapHour(16, 0, true)).toBe(1);
    expect(snapHour(90, 0, true)).toBe(3);
    expect(snapHour(350, 0, true)).toBe(12);
    // At :45 the hand of 3 is drawn from 90° to 112.5°: anywhere along it means 3.
    expect(snapHour(112, 45, true)).toBe(3);
    expect(snapHour(128, 45, true)).toBe(4);
    // 11:50 is drawn from 330° to 355°, 12:50 from 0° to 25°.
    expect(snapHour(354, 50, true)).toBe(11);
    expect(snapHour(359, 50, true)).toBe(12);
    expect(snapHour(20, 50, true)).toBe(12);
  });

  it('pointing the hour handle at a numeral gives that hour, whatever the minutes', () => {
    for (const minutes of [0, 30, 45, 55])
      for (let h = 1; h <= 12; h++) {
        expect(snapHour(h * 30, minutes, true)).toBe(h);
        // Along the drawn hand too, to its tip.
        expect(snapHour(h * 30 + minutes * 0.5, minutes, true)).toBe(h);
      }
    // The review case: the handle at the numeral 1 with 45 minutes set is 1:45, not 12:45.
    expect(snapHour(30, 45, true)).toBe(1);
    // Round 12: 12:55 is drawn from 0° to 27.5°, 11:55 from 330° to 357.5°.
    expect(snapHour(0, 55, true)).toBe(12);
    expect(snapHour(358, 55, true)).toBe(11);
    expect(snapHour(359.5, 55, true)).toBe(12);
    expect(snapHour(27, 55, true)).toBe(12);
    expect(snapHour(29, 55, true)).toBe(1);
  });

  it('snaps the minutes to 5 minutes, whatever the precision', () => {
    expect(snapMinutes(0)).toBe(0);
    expect(snapMinutes(14)).toBe(0);
    expect(snapMinutes(16)).toBe(5);
    expect(snapMinutes(44)).toBe(5);
    expect(snapMinutes(46)).toBe(10);
    expect(snapMinutes(200)).toBe(35);
    expect(snapMinutes(32)).toBe(5);
    expect(snapMinutes(357)).toBe(0);
    expect(snapMinutes(335)).toBe(55);
  });

  it('steps hours and minutes round the dial; minutes by 5 and never change the hour', () => {
    expect(stepHour(12, 1)).toBe(1);
    expect(stepHour(1, -1)).toBe(12);
    expect(stepHour(5, 1)).toBe(6);
    expect(stepMinutes(45, 1)).toBe(50);
    expect(stepMinutes(55, 1)).toBe(0);
    expect(stepMinutes(0, -1)).toBe(55);
    expect(stepMinutes(30, -2)).toBe(20);
  });
});

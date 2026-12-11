import { describe, expect, it } from 'vitest';
import {
  ARITHMETIC_KINDS,
  CLOCK_KINDS,
  ENGLISH_GAMES,
  PYRAMID_KINDS,
} from '#lib/curriculum/games.js';
import { GRADE_IDS } from '#lib/curriculum/index.js';
import {
  ARITHMETIC_KIND_SLUGS,
  CLOCK_KIND_SLUGS,
  ENGLISH_GAME_SLUGS,
  GRADE_SLUGS,
  params,
  PYRAMID_KIND_SLUGS,
} from './params.js';

describe('params', () => {
  it('repeat the registry lists exactly', () => {
    expect(GRADE_SLUGS).toEqual(GRADE_IDS);
    expect(ENGLISH_GAME_SLUGS).toEqual(ENGLISH_GAMES);
    expect(ARITHMETIC_KIND_SLUGS).toEqual(ARITHMETIC_KINDS);
    expect(PYRAMID_KIND_SLUGS).toEqual(PYRAMID_KINDS);
    expect(CLOCK_KIND_SLUGS).toEqual(CLOCK_KINDS);
  });

  it('match only the listed values', async () => {
    type Matcher = { '~standard': { validate: (value: unknown) => unknown } };
    const check = async (schema: Matcher, value: string) =>
      !('issues' in ((await schema['~standard'].validate(value)) as object));
    expect(await check(params.pyramidKind, 'mixed')).toBe(true);
    expect(await check(params.pyramidKind, 'nope')).toBe(false);
    expect(await check(params.arithmeticKind, 'mixed')).toBe(false);
    expect(await check(params.clockKind, 'analog')).toBe(true);
    expect(await check(params.clockKind, 'mixed')).toBe(false);
    expect(await check(params.grade, '2')).toBe(true);
    expect(await check(params.grade, '3')).toBe(false);
    expect(await check(params.grade, '01')).toBe(false);
  });
});

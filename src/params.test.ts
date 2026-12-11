import { describe, expect, it } from 'vitest';
import { ARITHMETIC_KINDS, ENGLISH_GAMES, PYRAMID_KINDS } from '#lib/curriculum/games.js';
import { ARITHMETIC_KIND_SLUGS, ENGLISH_GAME_SLUGS, params, PYRAMID_KIND_SLUGS } from './params.js';

describe('params', () => {
  it('repeat the registry lists exactly', () => {
    expect(ENGLISH_GAME_SLUGS).toEqual(ENGLISH_GAMES);
    expect(ARITHMETIC_KIND_SLUGS).toEqual(ARITHMETIC_KINDS);
    expect(PYRAMID_KIND_SLUGS).toEqual(PYRAMID_KINDS);
  });

  it('match only the listed values', async () => {
    const check = async (schema: (typeof params)['pyramidKind'], value: string) =>
      !('issues' in (await schema['~standard'].validate(value)));
    expect(await check(params.pyramidKind, 'mixed')).toBe(true);
    expect(await check(params.pyramidKind, 'nope')).toBe(false);
    expect(await check(params.arithmeticKind, 'mixed')).toBe(false);
  });
});

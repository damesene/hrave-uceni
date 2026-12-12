import { isRedirect } from '@sveltejs/kit';
import { describe, expect, it, vi } from 'vitest';
import type { GradeDef } from '#lib/curriculum/grades.js';
import { load as englishLoad } from '../routes/[grade=grade]/english/+layout.js';
import { load as mathLoad } from '../routes/[grade=grade]/math/+layout.js';
import { load as problemsLoad } from '../routes/[grade=grade]/math/problems/+layout.js';
import { load as worldLoad } from '../routes/[grade=grade]/world/+layout.js';
import { load as clockLoad } from '../routes/[grade=grade]/world/clock/+layout.js';

// Grade 1 has math only, grade 2 nothing: the subject layouts must redirect (D6).
vi.mock('#lib/curriculum/grades.js', () => ({
  GRADES: [
    {
      id: '1',
      name: 'test',
      subjects: [{ subject: 'math', games: [{ id: 'pyramids' }], content: {} }],
    },
    { id: '2', name: 'empty', subjects: [] },
    {
      id: '3',
      name: 'clock',
      subjects: [{ subject: 'world', games: [{ id: 'clock' }], content: {} }],
    },
  ] satisfies readonly GradeDef[],
}));

type Load = (event: { params: { grade: string }; fetch: typeof fetch }) => unknown;

/** Runs a layout load; returns the redirect it throws, or null. */
async function redirectOf(
  load: Load,
  grade: string,
  fetchFn: typeof fetch = vi.fn(),
): Promise<{ status: number; location: string } | null> {
  try {
    await load({ params: { grade }, fetch: fetchFn });
    return null;
  } catch (thrown) {
    if (!isRedirect(thrown)) throw thrown;
    return { status: thrown.status, location: thrown.location };
  }
}

// The generated LayoutLoad types need the whole event; the loads read only params and fetch.
const english = englishLoad as unknown as Load;
const math = mathLoad as unknown as Load;
const problems = problemsLoad as unknown as Load;
const world = worldLoad as unknown as Load;
const clock = clockLoad as unknown as Load;

describe('subject layouts call the subject guard (D6)', () => {
  it('send a grade without English home, before any fetch', async () => {
    const fetchFn = vi.fn();
    expect(await redirectOf(english, '1', fetchFn)).toEqual({ status: 307, location: '/1' });
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it('let a grade with math in, and send one without it home', async () => {
    expect(await redirectOf(math, '1')).toBeNull();
    expect(await redirectOf(math, '2')).toEqual({ status: 307, location: '/2' });
  });

  it('a math section the grade does not enable sends it home', async () => {
    expect(await redirectOf(problems, '1')).toEqual({ status: 307, location: '/1' });
  });
});

describe('Prvouka layouts call their guards (D6)', () => {
  it('let a grade with the clock in, and send others home', async () => {
    expect(await redirectOf(world, '3')).toBeNull();
    expect(await redirectOf(clock, '3')).toBeNull();
    expect(await redirectOf(world, '1')).toEqual({ status: 307, location: '/1' });
    expect(await redirectOf(clock, '1')).toEqual({ status: 307, location: '/1' });
  });
});

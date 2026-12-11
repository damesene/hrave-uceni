import { describe, expect, it, vi } from 'vitest';
import { gradeGames, gradeHasSubject, gradeOffer, gradeSubjects, gradeVariants } from './index.js';

// A grade that enables a variant subset and only math, as later grades will.
vi.mock('./grades.js', () => ({
  GRADES: [
    {
      id: '1',
      name: 'test',
      subjects: [
        {
          subject: 'math',
          games: [{ id: 'pyramids', variants: ['addition'] }, { id: 'learn' }],
          content: {},
        },
      ],
    },
    // D3: a grade before its content.
    { id: '2', name: 'empty', subjects: [] },
  ],
}));

describe('grade lookups with a partial grade', () => {
  it('returns the listed variant subset, else all registry variants', () => {
    expect(gradeVariants('1', 'math', 'pyramids')).toEqual(['addition']);
    expect(gradeVariants('1', 'math', 'learn')).toEqual(['addition', 'subtraction']);
    expect(gradeVariants('1', 'math', 'cauldron')).toEqual([]);
  });

  it('knows which subjects and games the grade has, in its order', () => {
    expect(gradeHasSubject('1', 'math')).toBe(true);
    expect(gradeHasSubject('1', 'english')).toBe(false);
    expect(gradeGames('1', 'math').map((g) => g.slug)).toEqual(['pyramids', 'learn']);
  });
});

describe('grade subjects and offer', () => {
  it('lists the subjects a grade has, and an empty grade says so (D3)', () => {
    expect(gradeSubjects('1').map((s) => s.id)).toEqual(['math']);
    expect(gradeOffer('1')).toBe('Matematika');
    expect(gradeSubjects('2')).toEqual([]);
    expect(gradeOffer('2')).toBe('Zatím tu nic není');
  });
});

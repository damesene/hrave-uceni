import { describe, expect, it, vi } from 'vitest';
import { requireGame, requireSubject, requireVariant } from './grade-guard.js';

// Grade 1 has math with only Learn and only its addition variant.
vi.mock('#lib/curriculum/grades.js', () => ({
  GRADES: [
    {
      id: '1',
      name: 'test',
      subjects: [
        { subject: 'math', games: [{ id: 'learn', variants: ['addition'] }], content: {} },
      ],
    },
  ],
}));

/** The redirect a guard throws, or null when it lets the page through. */
function redirectOf(guard: () => void): { status: number; location: string } | null {
  try {
    guard();
    return null;
  } catch (thrown) {
    const { status, location } = thrown as { status: number; location: string };
    return { status, location };
  }
}

describe('grade guards (D6)', () => {
  const home = { status: 307, location: '/1' };

  it('let enabled subjects, games and variants through', () => {
    expect(redirectOf(() => requireSubject('1', 'math'))).toBeNull();
    expect(redirectOf(() => requireGame('1', 'math', 'learn'))).toBeNull();
    expect(redirectOf(() => requireVariant('1', 'math', 'learn', 'addition'))).toBeNull();
  });

  it('send anything else to the grade home', () => {
    expect(redirectOf(() => requireSubject('1', 'english'))).toEqual(home);
    expect(redirectOf(() => requireGame('1', 'math', 'cauldron'))).toEqual(home);
    expect(redirectOf(() => requireGame('1', 'english', 'quiz'))).toEqual(home);
    expect(redirectOf(() => requireVariant('1', 'math', 'learn', 'subtraction'))).toEqual(home);
    expect(redirectOf(() => requireVariant('1', 'math', 'pyramids', 'mixed'))).toEqual(home);
  });
});

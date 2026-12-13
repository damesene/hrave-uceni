import { describe, expect, it } from 'vitest';
import { gradeGames, gradeSubjects, GRADE_IDS } from '#lib/curriculum/index.js';
import type { RecentGame } from '../progress/files.js';
import {
  CHALLENGE_GAMES,
  challengeCount,
  challengeDone,
  challengeKey,
  dailyChallenges,
  dayGames,
  paidIn,
} from './challenges.js';
import { CHALLENGES_PER_DAY } from './numbers.js';

describe('daily challenges (A17, F6)', () => {
  it('names the games each grade has (Speech left out: it needs a microphone)', () => {
    for (const grade of GRADE_IDS) {
      const games = gradeSubjects(grade).flatMap((s) =>
        gradeGames(grade, s.id).map((g) => `${s.id}:${g.slug}`),
      );
      expect(CHALLENGE_GAMES[grade] ?? [], grade).toEqual(
        games.filter((g) => g !== 'english:speech'),
      );
    }
  });

  it('offers three different ones a day, the same all day, a game of the grade first', () => {
    const a = dailyChallenges('2026-12-13', 'anicka', '2');
    expect(a).toHaveLength(CHALLENGES_PER_DAY);
    expect(new Set(a.map((c) => c.id)).size).toBe(a.length);
    expect(a[0].kind).toBe('play');
    expect(CHALLENGE_GAMES['2']).toContain(a[0].game);
    expect(dailyChallenges('2026-12-13', 'anicka', '2')).toEqual(a);
    // Other days and other children get others (over a month, not all alike).
    const month = Array.from({ length: 30 }, (_, i) =>
      JSON.stringify(dailyChallenges(`2026-11-${String(i + 1).padStart(2, '0')}`, 'anicka', '2')),
    );
    expect(new Set(month).size).toBeGreaterThan(10);
    // A grade without games still gets three.
    expect(dailyChallenges('2026-12-13', 'anicka', '9')).toHaveLength(CHALLENGES_PER_DAY);
  });

  it('counts the finished games of the child’s local day from recent', () => {
    const recent: RecentGame[] = [
      {
        id: 'a',
        g: 'english:quiz',
        gr: '2',
        at: '2026-12-12T23:30:00.000Z',
        n: 10,
        f: 1,
        r: 9,
        s: 3,
        z: 60,
      },
      {
        id: 'b',
        g: 'math:train',
        gr: '2',
        at: '2026-12-13T08:00:00.000Z',
        n: 5,
        f: 1,
        r: 4,
        s: 1,
        z: 60,
      },
      { id: 'c', g: 'math:train', gr: '2', at: '2026-12-13T09:00:00.000Z', n: 5, r: 5, z: 60 },
      {
        id: 'd',
        g: 'world:clock',
        gr: '2',
        at: '2026-12-12T22:00:00.000Z',
        n: 5,
        f: 1,
        r: 5,
        z: 60,
      },
      // Another grade's game is that grade's challenges' only.
      {
        id: 'e',
        g: 'math:learn',
        gr: '1',
        at: '2026-12-13T08:30:00.000Z',
        n: 5,
        f: 1,
        r: 5,
        z: 60,
      },
    ];
    const day = dayGames(recent, '2026-12-13', '2');
    expect(dayGames(recent, '2026-12-13', '1').map((g) => g.g)).toEqual(['math:learn']);
    // 23:30 UTC is 0:30 in Prague; the unfinished one does not count; 22:00 UTC is 23:00 the day before.
    expect(day.map((g) => g.g)).toEqual(['english:quiz', 'math:train']);
    expect(challengeCount({ id: 'games', kind: 'games', target: 3 }, day)).toBe(2);
    expect(challengeCount({ id: 'right', kind: 'right', target: 15 }, day)).toBe(13);
    expect(challengeDone({ id: 'gold', kind: 'gold', target: 1 }, day)).toBe(true);
    expect(challengeDone({ id: 'variety', kind: 'variety', target: 2 }, day)).toBe(true);
    expect(
      challengeDone({ id: 'play:world:clock', kind: 'play', target: 1, game: 'world:clock' }, day),
    ).toBe(false);
    expect(challengeCount({ id: 'right', kind: 'right', target: 5 }, day)).toBe(5);
  });

  it('pays each grade’s challenges under their own key', () => {
    expect(challengeKey('2', 'games')).toBe('2:games');
    const paid = [
      challengeKey('1', 'games'),
      challengeKey('2', 'games'),
      challengeKey('2', 'gold'),
    ];
    expect(paidIn(paid, '2')).toBe(2);
    expect(paidIn(paid, '1')).toBe(1);
    expect(paidIn(paid, '3')).toBe(0);
  });
});

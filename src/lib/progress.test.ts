import { describe, expect, it } from 'vitest';
import { judged, pillsPerRow, pillStates, progressText, type RoundResult } from './progress.js';

describe('game progress pills', () => {
  it('shows results, the current round and the rounds to come', () => {
    const states = pillStates(['right', 'wrong'], 5, 2).map((p) => p.state);
    expect(states).toEqual(['right', 'wrong', 'current', 'future', 'future']);
  });

  it('a played round keeps its result while it is still current', () => {
    expect(pillStates(['wrong'], 3, 0)[0]).toEqual({ state: 'wrong', current: true });
  });

  it('only the first answer of a round counts', () => {
    let results: RoundResult[] = [];
    results = judged(results, 0, 'wrong');
    results = judged(results, 0, 'right');
    expect(results).toEqual(['wrong']);
    results = judged(results, 1, 'right');
    expect(results).toEqual(['wrong', 'right']);
  });

  it('puts up to 12 in a row and balances more rows', () => {
    expect(pillsPerRow(3)).toBe(3);
    expect(pillsPerRow(12)).toBe(12);
    expect(pillsPerRow(13)).toBe(7);
    expect(pillsPerRow(20)).toBe(10);
    expect(pillsPerRow(30)).toBe(10);
  });

  it('tells a screen reader where the game is and how it goes', () => {
    const results: RoundResult[] = ['right', 'right', 'wrong', 'right', 'right'];
    expect(progressText('Otázka', results, 10, 5, true)).toBe('Otázka 6 z 10, správně 4, špatně 1');
    expect(progressText('Dvojice', ['done'], 8, 1, false)).toBe('Dvojice 2 z 8');
    expect(progressText('Otázka', results, 5, 5, true)).toBe('Otázka 5 z 5, správně 4, špatně 1');
    expect(progressText('Poslechnuto', ['done', undefined, 'done'], 4, -1, false)).toBe(
      'Poslechnuto 2 z 4',
    );
  });
});

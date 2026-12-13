import { describe, expect, it } from 'vitest';
import { emptyProgress, formatFile, parseProgress } from './files.js';

describe('formatFile', () => {
  it('indents, with flat objects as one compact line', () => {
    const text = formatFile({
      version: 1,
      items: { 'math:7+8': { l: 2, r: 1, w: 0 }, 'en:hat:cs-en': { l: 1, r: 0, w: 1, p: 2 } },
      applied: [],
      empty: {},
      best: { 'english:quiz': { correct: 1, total: 2, mode: 'score', stars: 1 } },
    });
    expect(text).toBe(`{
  "version": 1,
  "items": {
    "math:7+8": {"l":2,"r":1,"w":0},
    "en:hat:cs-en": {"l":1,"r":0,"w":1,"p":2}
  },
  "applied": [],
  "empty": {},
  "best": {
    "english:quiz": {"correct":1,"total":2,"mode":"score","stars":1}
  }
}
`);
    expect(JSON.parse(text)).toBeTruthy();
  });
});

describe('parseProgress', () => {
  const NOW = '2026-12-13T10:00:00.000Z';
  const game = { id: 'game-0001', g: 'english:quiz', at: NOW, n: 3 };

  it('takes a file with or without recent games (F2 added them)', () => {
    const before = emptyProgress('1', NOW);
    delete before.recent;
    expect(parseProgress(before)).not.toBeNull();
    expect(parseProgress({ ...before, recent: [game] })).not.toBeNull();
  });

  it("takes an item's sticker mark (F5): 1 to 3, or none", () => {
    const p = emptyProgress('1', NOW);
    const marked = (s: unknown) => ({ ...p, items: { 'math:3+4': { l: 4, r: 3, w: 1, s } } });
    expect(parseProgress(marked(undefined))).not.toBeNull();
    expect(parseProgress(marked(3))).not.toBeNull();
    expect(parseProgress(marked(4))).toBeNull();
    expect(parseProgress(marked('3'))).toBeNull();
  });

  it('refuses broken recent games', () => {
    const p = emptyProgress('1', NOW);
    expect(parseProgress({ ...p, recent: {} })).toBeNull();
    expect(parseProgress({ ...p, recent: [{ ...game, n: -1 }] })).toBeNull();
    expect(parseProgress({ ...p, recent: [{ ...game, at: 5 }] })).toBeNull();
  });
});

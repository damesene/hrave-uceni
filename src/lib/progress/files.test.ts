import { describe, expect, it } from 'vitest';
import { formatFile } from './files.js';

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

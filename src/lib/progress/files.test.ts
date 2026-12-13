import { describe, expect, it } from 'vitest';
import {
  emptyHistory,
  emptyProgress,
  formatFile,
  parseHistory,
  parseProgress,
  parseUser,
} from './files.js';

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

  it('refuses broken recent games', () => {
    const p = emptyProgress('1', NOW);
    expect(parseProgress({ ...p, recent: {} })).toBeNull();
    expect(parseProgress({ ...p, recent: [{ ...game, n: -1 }] })).toBeNull();
    expect(parseProgress({ ...p, recent: [{ ...game, at: 5 }] })).toBeNull();
  });
});

describe('F3 additions', () => {
  it('history days take parent actions, or none', () => {
    const day = emptyHistory('2026-12-13');
    expect(parseHistory(day)).not.toBeNull();
    const action = { item: 'math:7+8', action: 'known', at: '2026-12-13T10:00:00.000Z' };
    expect(parseHistory({ ...day, actions: [action] })).not.toBeNull();
    expect(parseHistory({ ...day, actions: [{ ...action, action: 'delete' }] })).toBeNull();
    expect(parseHistory({ ...day, actions: [{ ...action, item: 'nope' }] })).toBeNull();
    expect(parseHistory({ ...day, actions: {} })).toBeNull();
  });

  it('items take a known-since time', () => {
    const p = emptyProgress('1', '2026-12-13T10:00:00.000Z');
    const item = { l: 4, r: 3, w: 0, t: '2026-12-13T10:00:00.000Z' };
    expect(parseProgress({ ...p, items: { 'math:7+8': { ...item, k: item.t } } })).not.toBeNull();
    expect(parseProgress({ ...p, items: { 'math:7+8': { ...item, k: 4 } } })).toBeNull();
  });

  it('user.json takes the PIN counters, or none', () => {
    const hash = { algorithm: 'PBKDF2-SHA256', iterations: 10000, salt: 'AA==', hash: 'AA==' };
    const user = {
      version: 1,
      login: 'anicka',
      name: 'Anička',
      avatar: '',
      grade: '2',
      created: '2026-12-01T00:00:00.000Z',
      password: hash,
      pin: hash,
      sessionVersion: 1,
      failedLogins: 0,
      lastAttempt: null,
    };
    expect(parseUser(user)).not.toBeNull();
    expect(parseUser({ ...user, failedPins: 2, lastPinAttempt: null })).not.toBeNull();
    expect(parseUser({ ...user, failedPins: -1 })).toBeNull();
  });
});

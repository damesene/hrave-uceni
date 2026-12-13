import { describe, expect, it } from 'vitest';
import {
  emptyHistory,
  emptyProgress,
  formatFile,
  historyIndexKey,
  historyKey,
  parseHistory,
  parseProgress,
  parseUser,
  progressKey,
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
  const game = { id: 'game-0001', g: 'english:quiz', gr: '1', at: NOW, n: 3 };

  it('takes a file with or without recent games (F2 added them)', () => {
    const before = emptyProgress(NOW);
    delete before.recent;
    expect(parseProgress(before)).not.toBeNull();
    expect(parseProgress({ ...before, recent: [game] })).not.toBeNull();
  });

  it("takes an item's sticker mark (F5): 1 to 3, or none", () => {
    const p = emptyProgress(NOW);
    const marked = (s: unknown) => ({ ...p, items: { 'math:3+4': { l: 4, r: 3, w: 1, s } } });
    expect(parseProgress(marked(undefined))).not.toBeNull();
    expect(parseProgress(marked(3))).not.toBeNull();
    expect(parseProgress(marked(4))).toBeNull();
    expect(parseProgress(marked('3'))).toBeNull();
  });

  it('refuses broken recent games', () => {
    const p = emptyProgress(NOW);
    expect(parseProgress({ ...p, recent: {} })).toBeNull();
    expect(parseProgress({ ...p, recent: [{ ...game, n: -1 }] })).toBeNull();
    expect(parseProgress({ ...p, recent: [{ ...game, at: 5 }] })).toBeNull();
    expect(parseProgress({ ...p, recent: [{ ...game, gr: undefined }] })).toBeNull();
  });

  it('keeps best results per grade', () => {
    const p = emptyProgress(NOW);
    const best = { correct: 2, total: 2, mode: 'score', stars: 3, at: NOW };
    expect(parseProgress({ ...p, best: { '1': { 'english:quiz:unit1': best } } })).not.toBeNull();
    // The layout before grades left the account: one grade's results at the top.
    expect(parseProgress({ ...p, best: { 'english:quiz:unit1': best } })).toBeNull();
    expect(parseProgress({ ...p, best: { '1': { 'english:quiz': 3 } } })).toBeNull();
  });

  it('has no grade: one file for every grade', () => {
    expect(emptyProgress(NOW)).not.toHaveProperty('grade');
    expect(progressKey('anicka')).toBe('users/anicka/progress.json');
    expect(historyKey('anicka', '2026-12-13')).toBe('users/anicka/history/2026-12-13.json');
    expect(historyIndexKey('anicka')).toBe('users/anicka/history/index.json');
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

  it('history games take their arrival parts, or none', () => {
    const game = {
      id: 'game-1',
      game: 'math:problems',
      grade: '2',
      started: '2026-12-13T09:00:00.000Z',
      finished: true,
      answers: [],
      practised: [],
      batches: ['batch-1'],
    };
    const day = { ...emptyHistory('2026-12-13'), games: [game] };
    const part = { rcv: '2026-12-13T09:10:00.000Z', a: 0, p: 0 };
    expect(parseHistory(day)).not.toBeNull();
    expect(parseHistory({ ...day, games: [{ ...game, parts: [part] }] })).not.toBeNull();
    for (const bad of [
      { ...part, a: -1 },
      { ...part, rcv: 'x' },
      { ...part, p: 1.5 },
    ])
      expect(parseHistory({ ...day, games: [{ ...game, parts: [bad] }] })).toBeNull();
    expect(parseHistory({ ...day, games: [{ ...game, parts: {} }] })).toBeNull();
  });

  it('items take a known-since time', () => {
    const p = emptyProgress('2026-12-13T10:00:00.000Z');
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

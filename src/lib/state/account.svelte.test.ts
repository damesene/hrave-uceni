// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync } from 'svelte';

/**
 * The request budget (A2) end to end in the browser modules: logged out,
 * nothing calls the API; logged in, a game is one request at its end.
 */
const PROFILE = { login: 'anicka', name: 'Anička', avatar: '', grade: '2' };
const EMPTY_PROGRESS = {
  version: 1,
  grade: '2',
  updated: '2026-12-13T10:00:00.000Z',
  items: {},
  best: {},
  applied: [],
};

let fetchMock: ReturnType<typeof vi.fn>;

async function load() {
  vi.resetModules();
  const account = await import('./account.svelte.js');
  const { gameRecorder } = await import('./recorder.js');
  return { ...account, gameRecorder };
}

/** A recorder needs a component (onDestroy is not used): call it as a plain function. */
beforeEach(() => {
  localStorage.clear();
  fetchMock = vi.fn(async (url: string) => {
    if (url === '/api/login') return new Response(JSON.stringify({ profile: PROFILE }));
    if (url.startsWith('/api/progress/'))
      return new Response(JSON.stringify({ profile: PROFILE, progress: EMPTY_PROGRESS }));
    if (url === '/api/results') return new Response(JSON.stringify({ applied: [] }));
    return new Response(null, { status: 204 });
  });
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

function playQuiz(gameRecorder: (typeof import('./recorder.js'))['gameRecorder']) {
  const record = gameRecorder('english:quiz');
  for (let i = 0; i < 10; i++) record.recordAnswer(`en:w${i}:cs-en`, i > 2, i);
  record.recordGame({ correct: 7, total: 10, mode: 'score' });
}

describe('logged out (A2, A8)', () => {
  it('makes no request at the start, while playing or at a game end', async () => {
    const { startAccount, claimPlayGrade, gameRecorder, account } = await load();
    startAccount();
    claimPlayGrade('2');
    playQuiz(gameRecorder);
    document.dispatchEvent(new Event('visibilitychange'));
    await Promise.resolve();
    expect(account.loggedIn).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(localStorage.getItem('hrave-uceni:results-queue')).toBeNull();
  });
});

describe('logged in', () => {
  it('logs in (then the progress) and plays a game with one more request', async () => {
    const { logIn, claimPlayGrade, gameRecorder, account } = await load();
    expect(await logIn('anicka', 'tajne-heslo', true)).toBe('ok');
    expect(account.profile?.name).toBe('Anička');
    await vi.waitFor(() => expect(account.progress).not.toBeNull());
    expect(fetchMock.mock.calls.map((c) => c[0])).toEqual(['/api/login', '/api/progress/2']);
    claimPlayGrade('2');
    const record = gameRecorder('english:quiz');
    record.recordAnswer('en:jacket:cs-en', true, 0);
    record.recordAnswer('en:jacket:cs-en', false, 0);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    record.recordGame({ correct: 1, total: 1, mode: 'score' });
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3));
    const [url, init] = fetchMock.mock.calls[2];
    expect(url).toBe('/api/results');
    const batch = JSON.parse(init.body);
    // First try only.
    expect(batch.games[0].answers).toEqual([
      expect.objectContaining({ item: 'en:jacket:cs-en', right: true }),
    ]);
    // The cached progress follows the stored batch, with the API's own code.
    await vi.waitFor(() =>
      expect(account.progress?.items['en:jacket:cs-en']).toMatchObject({ l: 2, r: 1, w: 0 }),
    );
  });

  it('a layout releases only its own grade claim', async () => {
    const { logIn, claimPlayGrade, canRecord } = await load();
    await logIn('anicka', 'tajne-heslo', true);
    // Subject to subject: the next layout claims before the old one is cleaned up.
    const releaseOld = claimPlayGrade('2');
    const releaseNew = claimPlayGrade('2');
    releaseOld();
    expect(canRecord()).toBe(true);
    releaseNew();
    expect(canRecord()).toBe(false);
  });

  it("records nothing in another grade than the account's", async () => {
    const { logIn, claimPlayGrade, gameRecorder, queue } = await load();
    await logIn('anicka', 'tajne-heslo', true);
    claimPlayGrade('1');
    playQuiz(gameRecorder);
    expect(queue.pending).toBe(false);
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    expect(fetchMock.mock.calls.map((c) => c[0])).not.toContain('/api/results');
  });

  it('loads the progress once per app start', async () => {
    localStorage.setItem('hrave-uceni:account', JSON.stringify(PROFILE));
    const { startAccount } = await load();
    startAccount();
    startAccount();
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    expect(fetchMock.mock.calls[0][0]).toBe('/api/progress/2');
  });

  it('forgets the account when the session ended', async () => {
    localStorage.setItem('hrave-uceni:account', JSON.stringify(PROFILE));
    fetchMock.mockResolvedValueOnce(new Response('{}', { status: 401 }));
    const { startAccount, account } = await load();
    startAccount();
    await vi.waitFor(() => expect(account.loggedIn).toBe(false));
  });

  it.each([503, 429])('keeps the batch and shows "Ukládá se později" after %i', async (code) => {
    const { logIn, claimPlayGrade, gameRecorder, account, queue } = await load();
    await logIn('anicka', 'tajne-heslo', true);
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    fetchMock.mockResolvedValueOnce(new Response('{}', { status: code }));
    claimPlayGrade('2');
    playQuiz(gameRecorder);
    await vi.waitFor(() => {
      flushSync();
      expect(account.savingLater).toBe(true);
    });
    expect(queue.state.outbox).toHaveLength(1);
  });

  it('drops a batch the API refuses (422) and warns', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { logIn, claimPlayGrade, gameRecorder, account, queue } = await load();
    await logIn('anicka', 'tajne-heslo', true);
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    fetchMock.mockResolvedValueOnce(new Response('{}', { status: 422 }));
    claimPlayGrade('2');
    playQuiz(gameRecorder);
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3));
    await vi.waitFor(() => expect(queue.pending).toBe(false));
    flushSync();
    expect(account.savingLater).toBe(false);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it('logs out: the cookie is cleared and the account forgotten', async () => {
    const { logIn, logOut, account } = await load();
    await logIn('anicka', 'tajne-heslo', true);
    await logOut();
    expect(account.loggedIn).toBe(false);
    expect(fetchMock.mock.calls.at(-1)![0]).toBe('/api/logout');
  });

  it('tells a wrong password and a wait apart', async () => {
    const { logIn } = await load();
    fetchMock.mockResolvedValueOnce(new Response('{}', { status: 401 }));
    expect(await logIn('anicka', 'x', true)).toBe('wrong');
    fetchMock.mockResolvedValueOnce(new Response('{}', { status: 429 }));
    expect(await logIn('anicka', 'x', true)).toBe('wait');
    fetchMock.mockRejectedValueOnce(new TypeError('offline'));
    expect(await logIn('anicka', 'x', true)).toBe('offline');
  });
});

describe('the progress shown (A11, A12)', () => {
  it('is null logged out', async () => {
    const { account } = await load();
    expect(account.shown).toBeNull();
  });

  it('follows a game at once, before its batch is sent and when it never is', async () => {
    localStorage.setItem('hrave-uceni:account', JSON.stringify(PROFILE));
    // The progress loads; every send fails (offline).
    fetchMock.mockImplementation(async (url: string) => {
      if (url.startsWith('/api/progress/'))
        return new Response(JSON.stringify({ profile: PROFILE, progress: EMPTY_PROGRESS }));
      throw new TypeError('offline');
    });
    const { startAccount, claimPlayGrade, gameRecorder, account } = await load();
    startAccount();
    await vi.waitFor(() => expect(account.progress).not.toBeNull());
    expect(account.shown?.best).toEqual({});
    claimPlayGrade('2');
    const record = gameRecorder('english:quiz', 'unit1');
    for (let i = 0; i < 10; i++) record.recordAnswer(`en:w${i}:cs-en`, true, i);
    flushSync();
    expect(account.shown?.items['en:w0:cs-en']).toMatchObject({ l: 2 });
    record.recordGame({ correct: 10, total: 10, mode: 'score' });
    flushSync();
    expect(account.shown?.best['english:quiz:unit1']).toMatchObject({ stars: 3 });
    expect(account.shown?.recent).toHaveLength(1);
    await vi.waitFor(() => expect(account.savingLater).toBe(true));
    // Not stored: the cache stays as loaded, the queue keeps the game.
    expect(account.progress?.best).toEqual({});
    expect(account.shown?.best['english:quiz:unit1']).toMatchObject({ stars: 3 });
  });

  it('records a word set too long for the API without it', async () => {
    localStorage.setItem('hrave-uceni:account', JSON.stringify(PROFILE));
    const { startAccount, claimPlayGrade, gameRecorder, queue } = await load();
    startAccount();
    claimPlayGrade('2');
    gameRecorder('english:quiz', 'a-very-long-unit-name-indeed').recordAnswer(
      'en:a:cs-en',
      true,
      0,
    );
    expect(queue.state.games[0].variant).toBeUndefined();
  });
});

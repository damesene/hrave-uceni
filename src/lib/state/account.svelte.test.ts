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
  months: [],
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
    if (url === '/api/login')
      return new Response(JSON.stringify({ profile: PROFILE, progress: EMPTY_PROGRESS }));
    if (url.startsWith('/api/progress/'))
      return new Response(JSON.stringify({ profile: PROFILE, progress: EMPTY_PROGRESS }));
    if (url === '/api/results') return new Response(JSON.stringify({ progress: EMPTY_PROGRESS }));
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
    const { startAccount, setPlayGrade, gameRecorder, account } = await load();
    startAccount();
    setPlayGrade('2');
    playQuiz(gameRecorder);
    document.dispatchEvent(new Event('visibilitychange'));
    await Promise.resolve();
    expect(account.loggedIn).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(localStorage.getItem('hrave-uceni:results-queue')).toBeNull();
  });
});

describe('logged in', () => {
  it('logs in with one request and plays a game with one more', async () => {
    const { logIn, setPlayGrade, gameRecorder, account } = await load();
    expect(await logIn('anicka', 'tajne-heslo', true)).toBe('ok');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(account.profile?.name).toBe('Anička');
    setPlayGrade('2');
    const record = gameRecorder('english:quiz');
    record.recordAnswer('en:jacket:cs-en', true, 0);
    record.recordAnswer('en:jacket:cs-en', false, 0);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    record.recordGame({ correct: 1, total: 1, mode: 'score' });
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    const [url, init] = fetchMock.mock.calls[1];
    expect(url).toBe('/api/results');
    const batch = JSON.parse(init.body);
    // First try only.
    expect(batch.games[0].answers).toEqual([
      expect.objectContaining({ item: 'en:jacket:cs-en', right: true }),
    ]);
  });

  it("records nothing in another grade than the account's", async () => {
    const { logIn, setPlayGrade, gameRecorder, queue } = await load();
    await logIn('anicka', 'tajne-heslo', true);
    setPlayGrade('1');
    playQuiz(gameRecorder);
    expect(queue.pending).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(1);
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

  it('shows "Ukládá se později" when a send failed', async () => {
    const { logIn, setPlayGrade, gameRecorder, account } = await load();
    await logIn('anicka', 'tajne-heslo', true);
    fetchMock.mockResolvedValueOnce(new Response('{}', { status: 503 }));
    setPlayGrade('2');
    playQuiz(gameRecorder);
    await vi.waitFor(() => {
      flushSync();
      expect(account.savingLater).toBe(true);
    });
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

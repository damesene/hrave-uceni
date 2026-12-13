import { describe, expect, it, vi } from 'vitest';
import type { ResultsBatch } from '#lib/progress/batch.js';
import { parseBatch } from '#lib/progress/batch.js';
import { ResultsQueue, SEND_EVERY_MS, type Run, type SendStatus } from './results-queue.js';
import { createStorage } from './storage.js';

const START = Date.parse('2026-12-13T10:00:00.000Z');

/**
 * A queue against a fake API that stores batch ids as progress.json's
 * `applied`; `beaconArrives` says whether a beacon reaches it.
 */
function setup(status: SendStatus = 'ok', beaconArrives = true) {
  let now = START;
  const sent: ResultsBatch[] = [];
  const beaconed: ResultsBatch[] = [];
  const applied: string[] = [];
  const send = vi.fn(async (batch: ResultsBatch) => {
    sent.push(batch);
    if (status !== 'ok') return { status };
    applied.push(batch.id);
    return { status, applied: [...applied] };
  });
  const queue = new ResultsQueue({
    storage: createStorage(() => null),
    now: () => now,
    send,
    beacon: (batch) => {
      beaconed.push(batch);
      if (beaconArrives) applied.push(batch.id);
      return true;
    },
  });
  queue.useLogin('anicka');
  const advance = (ms: number) => (now += ms);
  return {
    queue,
    sent,
    beaconed,
    send,
    applied,
    advance,
    setStatus: (s: SendStatus) => (status = s),
  };
}

const run = (id: string): Run => ({
  id: `game-${id.padStart(8, '0')}`,
  game: 'math:problems',
  started: new Date(START).toISOString(),
});

function play(queue: ResultsQueue, id: string, answers = 3) {
  const r = run(id);
  for (let i = 0; i < answers; i++) queue.answer(r, `math:${i}+1`, i % 2 === 0);
  queue.finish(r, { correct: 2, total: answers, mode: 'score' }, 30);
  return queue.gameEnded();
}

describe('ResultsQueue (A2)', () => {
  it('sends nothing during a game, one batch at its end', async () => {
    const { queue, send, sent } = setup();
    const r = run('1');
    for (let i = 0; i < 10; i++) queue.answer(r, 'math:7+8', true);
    expect(send).not.toHaveBeenCalled();
    queue.finish(r, { correct: 10, total: 10, mode: 'score' }, 60);
    await queue.gameEnded();
    expect(send).toHaveBeenCalledTimes(1);
    expect(parseBatch(sent[0], START)).toEqual(sent[0]);
    expect(sent[0].games[0]).toMatchObject({ finished: true, seconds: 60 });
    expect(queue.pending).toBe(false);
  });

  it('sends at most every 2 minutes; later games wait for the next end', async () => {
    const { queue, sent, advance } = setup();
    await play(queue, '1');
    advance(60_000);
    await play(queue, '2');
    expect(sent).toHaveLength(1);
    advance(SEND_EVERY_MS - 60_000);
    await play(queue, '3');
    expect(sent).toHaveLength(2);
    expect(sent[1].games.map((g) => g.id)).toEqual([run('2').id, run('3').id]);
  });

  it('keeps everything when the API fails, and the same batch is sent again', async () => {
    const { queue, sent, setStatus, advance } = setup('failed');
    await play(queue, '1');
    expect(queue.state.failed).toBe(true);
    expect(queue.pending).toBe(true);
    setStatus('ok');
    advance(SEND_EVERY_MS);
    await play(queue, '2');
    expect(sent.map((b) => b.id)).toEqual([sent[0].id, sent[0].id, sent[2].id]);
    expect(sent[2].games.map((g) => g.id)).toEqual([run('2').id]);
    expect(queue.state).toMatchObject({ failed: false, outbox: [], games: [] });
  });

  it('a network error counts as failed', async () => {
    const { queue, send } = setup();
    send.mockRejectedValueOnce(new Error('offline'));
    await play(queue, '1');
    expect(queue.state.failed).toBe(true);
  });

  it('stops when the session ended', async () => {
    const { queue, sent, advance } = setup('logged-out');
    await play(queue, '1');
    expect(queue.state.loggedOut).toBe(true);
    advance(SEND_EVERY_MS);
    await play(queue, '2');
    expect(sent).toHaveLength(1);
  });

  it('page hide sends what waits with sendBeacon, also an unfinished game', async () => {
    const { queue, beaconed, advance, sent } = setup();
    await play(queue, '1');
    queue.answer(run('2'), 'math:1+1', true);
    queue.pageHidden();
    expect(beaconed).toHaveLength(1);
    expect(beaconed[0].games[0]).toMatchObject({ id: run('2').id, finished: false });
    // Kept until the API confirms it.
    expect(queue.state.outbox).toEqual([{ ...beaconed[0], beaconed: true }]);
    // Hiding again sends nothing new.
    queue.pageHidden();
    expect(beaconed).toHaveLength(1);
    // The rest of the game comes later under the same id.
    queue.answer(run('2'), 'math:2+1', false);
    advance(SEND_EVERY_MS);
    queue.finish(run('2'), { correct: 1, total: 2, mode: 'score' }, 20);
    await queue.gameEnded();
    // The beacon arrived: the answer to the next send says so, and it is not sent again.
    expect(sent).toHaveLength(2);
    expect(sent.at(-1)!.games[0]).toMatchObject({ id: run('2').id, finished: true });
    expect(sent.at(-1)!.games[0].answers.map((a) => a.item)).toEqual(['math:2+1']);
    expect(queue.pending).toBe(false);
  });

  it('a beacon lost offline is sent again', async () => {
    const { queue, sent, advance, beaconed } = setup('ok', false);
    queue.answer(run('1'), 'math:1+1', true);
    queue.pageHidden();
    advance(SEND_EVERY_MS);
    await play(queue, '2');
    expect(sent.map((b) => b.id)).toEqual([expect.any(String), beaconed[0].id]);
    expect(queue.pending).toBe(false);
  });

  it('the progress at the app start confirms beacons that arrived', () => {
    const { queue, applied } = setup();
    queue.answer(run('1'), 'math:1+1', true);
    queue.pageHidden();
    queue.acknowledge(applied);
    expect(queue.pending).toBe(false);
  });

  it('cuts many games into batches the API takes', async () => {
    const { queue, sent, setStatus, advance } = setup('failed');
    for (let i = 0; i < 70; i++) {
      await play(queue, String(i), 20);
      advance(1000);
    }
    setStatus('ok');
    advance(SEND_EVERY_MS);
    await queue.send();
    const batches = new Map(sent.map((b) => [b.id, b]));
    expect(batches.size).toBeGreaterThan(1);
    for (const batch of batches.values()) {
      expect(JSON.stringify(batch).length).toBeLessThan(64 * 1024);
      expect(parseBatch(batch, START)).not.toBeNull();
    }
    expect(queue.pending).toBe(false);
  });

  it('sends what waits once the same child logs in again', async () => {
    const { queue, sent, setStatus, advance } = setup('logged-out');
    await play(queue, '1');
    setStatus('ok');
    queue.useLogin('anicka');
    advance(SEND_EVERY_MS);
    await play(queue, '2');
    expect(sent).toHaveLength(3);
    expect(queue.pending).toBe(false);
  });

  it('drops what another login left', async () => {
    const { queue } = setup('failed');
    await play(queue, '1');
    queue.useLogin('pepa');
    expect(queue.pending).toBe(false);
  });
});

/** A source of numbers in [0, 1), like `Math.random`; tests pass a seeded one. */
export type Random = () => number;

/** A shuffled copy (Fisher-Yates). */
export function shuffle<T>(arr: readonly T[], random: Random = Math.random): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** A random item of a non-empty list. */
export function pick<T>(items: readonly T[], random: Random = Math.random): T {
  return items[Math.floor(random() * items.length)];
}

/** Waits `ms`; resolves `cancelled` at once when `signal` aborts (before or during the wait). */
export function delay(ms: number, signal?: AbortSignal): Promise<'done' | 'cancelled'> {
  if (signal?.aborted) return Promise.resolve('cancelled');
  return new Promise((resolve) => {
    const onAbort = () => {
      clearTimeout(id);
      resolve('cancelled');
    };
    const id = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve('done');
    }, ms);
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

/** `setTimeout` that never fires once `signal` aborts. */
export function after(ms: number, fn: () => void, signal: AbortSignal): void {
  void delay(ms, signal).then((status) => {
    if (status === 'done') fn();
  });
}

/**
 * Whether a game's window key handler may take this key: focus is on the page
 * itself or inside the game. A focused header link keeps its keys. A handler
 * that acts on a key calls `preventDefault()`, so a focused button inside the
 * game is not clicked as well (Enter would answer and continue at once).
 */
export function gameKey(e: KeyboardEvent, game: Element | undefined): boolean {
  const target = e.target;
  return target === document.body || (target instanceof Node && !!game?.contains(target));
}

/** For exhaustive branches: a value that should be impossible fails type checking here. */
export function assertNever(value: never): never {
  throw new Error(`Unexpected value: ${String(value)}`);
}

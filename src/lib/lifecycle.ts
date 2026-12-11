import { onDestroy } from 'svelte';

/**
 * A signal aborted when the calling component is destroyed. Pass it to
 * speech, `delay` and `after`, so nothing a component started can act
 * (speak, navigate, change state) once it is gone. Call during init.
 */
export function destroySignal(): AbortSignal {
  const controller = new AbortController();
  onDestroy(() => controller.abort());
  return controller.signal;
}

/**
 * One sequence at a time inside a component (a card being read out, a
 * preview, a timed reset): `start()` aborts the previous sequence and returns
 * the signal of the new one, which is also aborted with `parent`.
 */
export function sequence(parent: AbortSignal) {
  let controller: AbortController | null = null;
  return {
    start(): AbortSignal {
      controller?.abort();
      controller = new AbortController();
      return AbortSignal.any([parent, controller.signal]);
    },
    stop(): void {
      controller?.abort();
      controller = null;
    },
  };
}

/**
 * Runs the steps in order and tells whether all of them ran. It stops once
 * `signal` aborts; a step's own result (a phrase cancelled or failed) does
 * not stop it, so game flow (answer → next question) never stalls on speech.
 */
export async function runSteps(
  signal: AbortSignal,
  steps: readonly (() => Promise<unknown>)[],
): Promise<boolean> {
  for (const step of steps) {
    if (signal.aborted) return false;
    await step();
  }
  return !signal.aborted;
}

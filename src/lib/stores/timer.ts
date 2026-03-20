import { writable } from 'svelte/store';

export const timerSeconds = writable(0);
export const timerStopped = writable(false);
export const timerIcon = writable('');
export const timerVisible = writable(false);

let interval: ReturnType<typeof setInterval> | null = null;

function tick() {
  timerStopped.subscribe(() => {})(); // just to init
  timerSeconds.update(s => Math.min(s + 1, 99 * 60 + 99));
}

export function startTimer() {
  stopTimerInterval();
  timerSeconds.set(0);
  timerStopped.set(false);
  timerIcon.set('');
  timerVisible.set(true);
  interval = setInterval(() => {
    let stopped = false;
    timerStopped.subscribe(v => stopped = v)();
    if (!stopped) tick();
  }, 1000);
}

export function stopTimer() {
  timerStopped.set(true);
}

export function hideTimer() {
  stopTimerInterval();
  timerVisible.set(false);
  timerSeconds.set(0);
}

export function setTimerIcon(icon: string) {
  timerIcon.set(icon);
}

function stopTimerInterval() {
  if (interval) {
    clearInterval(interval);
    interval = null;
  }
}

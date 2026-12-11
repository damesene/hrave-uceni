import { writable, get } from 'svelte/store';

export const timerSeconds = writable(0);
export const timerStopped = writable(false);
export const timerIcon = writable('');
export const timerVisible = writable(false);

let interval: ReturnType<typeof setInterval> | null = null;

export function startTimer() {
  stopTimerInterval();
  timerSeconds.set(0);
  timerStopped.set(false);
  timerVisible.set(true);
  interval = setInterval(() => {
    if (!get(timerStopped)) {
      timerSeconds.update((s) => Math.min(s + 1, 99 * 60 + 99));
    }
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

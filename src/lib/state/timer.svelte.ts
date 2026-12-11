/** The header's game timer; display stops at 99:59. */
export const TIMER_MAX_SECONDS = 99 * 60 + 59;

export function formatTimer(seconds: number): string {
  const s = Math.min(Math.max(0, Math.floor(seconds)), TIMER_MAX_SECONDS);
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

class GameTimer {
  seconds = $state(0);
  visible = $state(false);
  /** Medal shown next to the time (set by ScoreIcon). */
  icon = $state('');
  #interval: ReturnType<typeof setInterval> | null = null;

  /** Resets and starts counting; shows the timer. */
  start(): void {
    this.#clear();
    this.seconds = 0;
    this.visible = true;
    this.#interval = setInterval(() => {
      if (this.seconds < TIMER_MAX_SECONDS) this.seconds++;
    }, 1000);
  }

  /** Freezes the time (the game is finished); stays visible. */
  stop(): void {
    this.#clear();
  }

  /** Hides and resets (the game is left). */
  hide(): void {
    this.#clear();
    this.visible = false;
    this.seconds = 0;
  }

  #clear(): void {
    if (this.#interval) clearInterval(this.#interval);
    this.#interval = null;
  }
}

export const timer = new GameTimer();

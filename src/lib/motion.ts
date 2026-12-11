import { prefersReducedMotion } from 'svelte/motion';

/** Timing of a Svelte transition (`fade`, `fly`, ...). */
interface Timing {
  duration?: number;
  delay?: number;
}

/**
 * Transition parameters that honour "reduce motion" in the system settings:
 * with it the transition is instant (no duration, no delay), otherwise the
 * parameters are returned as they are. Wrap every Svelte transition's
 * parameters: `in:fly={motion({ x: 30, duration: 280 })}`.
 */
export function motion<T extends Timing>(
  params: T,
  reduced: boolean = prefersReducedMotion.current,
): T {
  return reduced ? { ...params, duration: 0, delay: 0 } : params;
}

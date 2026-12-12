import { afterNavigate } from '$app/navigation';
import { navigating } from '$app/state';
import { motion } from '#lib/motion.js';

/**
 * A page change: the new content rises 8 px. Only a transform, never a fade:
 * opacity (like filter, mask or will-change of them) on an ancestor of a glass
 * card makes it a backdrop root, and the card blurs nothing until it ends.
 */
export const PAGE_ENTER_MS = 200;
/** Loading shorter than this shows nothing; longer, the skeleton (no flash on fast loads). */
export const SKELETON_DELAY_MS = 400;

/**
 * The page-change animation (Web Animations): with reduced motion its duration
 * is 0 (motion()), and pageTransitions skips it.
 */
export function pageEnter(reduced?: boolean): {
  keyframes: Keyframe[];
  options: KeyframeAnimationOptions;
} {
  const { duration } = motion({ duration: PAGE_ENTER_MS }, reduced);
  return {
    keyframes: [{ transform: 'translateY(8px)' }, { transform: 'none' }],
    options: { id: 'page-enter', duration, easing: 'cubic-bezier(0.2, 0.7, 0.3, 1)' },
  };
}

/**
 * Lifts the content under the header into place on every page change (not on the first
 * load, not when only the query changes): the header stays, game rounds never
 * navigate, so they never move. Call while the layout is created.
 */
export function pageTransitions(content: () => HTMLElement | undefined): void {
  afterNavigate(({ from, to }) => {
    if (!from || !to || from.url.pathname === to.url.pathname) return;
    const el = content();
    const { keyframes, options } = pageEnter();
    if (el && options.duration) el.animate(keyframes, options);
  });
}

/**
 * True while a page change has waited more than SKELETON_DELAY_MS: its load is
 * fetching content (English words, the dictionary, cauldron and train stories).
 * Call while a component is created.
 */
export function slowNavigation(): { readonly current: boolean } {
  let slow = $state(false);
  $effect(() => {
    if (!navigating.to) {
      slow = false;
      return;
    }
    const timer = setTimeout(() => (slow = true), SKELETON_DELAY_MS);
    return () => clearTimeout(timer);
  });
  return {
    get current() {
      return slow;
    },
  };
}

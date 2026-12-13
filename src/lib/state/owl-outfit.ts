/**
 * The dressed owl across the app (A18, F6): what a logged-in child's owl
 * wears in the nest, in its colours, for `OwlGuide`'s `worn` on the menus,
 * the done screen and "Můj pokrok". Logged out: undefined, the plain owl.
 * From the wallet loaded at the app start: no request.
 */
import { wornProps } from '#lib/nest/art.js';
import type { OwlProp } from '#lib/owl/owl.js';
import { account } from './account.svelte.js';

/** `bubble: false` leaves the greeting out (the done screen crops to the owl). */
export function dressedOwl({ bubble = true }: { bubble?: boolean } = {}): OwlProp[] | undefined {
  const wallet = account.wallet;
  if (!wallet) return undefined;
  const props = wornProps(wallet.nest);
  return bubble ? props : props.filter((p) => p.slot !== 'bubble');
}

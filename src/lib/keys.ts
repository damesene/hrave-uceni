import { gameKey } from './utils.js';

/**
 * Where a focused element may be when Enter confirms: `page`, only with
 * nothing in the game focused (a focused button keeps its Enter and is
 * clicked); `game`, also from a focused control in the game (Enter answers
 * and that control is not clicked); or a test of the focused element.
 */
export type EnterFrom = 'page' | 'game' | ((target: Element) => boolean);

export interface GameKeys {
  /** Whether the game takes keys now (it is being played, a cell is selected); default true. */
  active?: boolean;
  /** 0 to 9. */
  digit?: (n: number) => void;
  /** Backspace. */
  clear?: () => void;
  /** Enter; leave it out while there is nothing to confirm, so Enter stays with the focused control. */
  confirm?: () => void;
  /** Default `page`. */
  enterFrom?: EnterFrom;
  /** The game's other keys (arrows, letters); returns whether it acted on the key. */
  other?: (e: KeyboardEvent) => boolean;
}

function enterAllowed(target: EventTarget | null, from: EnterFrom): boolean {
  if (target === document.body || from === 'game') return true;
  return typeof from === 'function' && target instanceof Element && from(target);
}

function act(e: KeyboardEvent, keys: GameKeys): boolean {
  if (e.key === 'Enter') {
    if (!keys.confirm || !enterAllowed(e.target, keys.enterFrom ?? 'page')) return false;
    keys.confirm();
    return true;
  }
  if (keys.digit && e.key >= '0' && e.key <= '9') {
    keys.digit(+e.key);
    return true;
  }
  if (keys.clear && e.key === 'Backspace') {
    keys.clear();
    return true;
  }
  return keys.other?.(e) ?? false;
}

/**
 * A game's window key handler (`<svelte:window onkeydown>`): digits, Backspace,
 * Enter and the game's own keys, by the rules every game follows. Keys typed
 * outside the game (a focused header link) are left alone (`gameKey`). A key
 * the game acts on is `preventDefault()`ed, so a focused button in the game is
 * not clicked as well; a key it ignores reaches the focused control.
 */
export function gameKeys(e: KeyboardEvent, game: Element | undefined, keys: GameKeys): void {
  if (keys.active === false || !gameKey(e, game)) return;
  if (act(e, keys)) e.preventDefault();
}

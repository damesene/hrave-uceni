// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { gameKeys, type GameKeys } from './keys.js';

const game = document.createElement('div');
const button = document.createElement('button');
const spoon = document.createElement('button');
spoon.dataset.spoon = '1';
const headerLink = document.createElement('a');
game.append(button, spoon);
document.body.append(game, headerLink);

/** Presses `key` on `target` with `keys` handling it; tells what happened. */
function press(key: string, target: EventTarget, keys: GameKeys) {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
  target.addEventListener('keydown', (e) => gameKeys(e as KeyboardEvent, game, keys), {
    once: true,
  });
  target.dispatchEvent(event);
  return event.defaultPrevented;
}

function keypad(extra: Partial<GameKeys> = {}) {
  return {
    digit: vi.fn<(n: number) => void>(),
    clear: vi.fn<() => void>(),
    confirm: vi.fn<() => void>(),
    ...extra,
  };
}

describe('gameKeys', () => {
  it('types digits, clears and confirms, and takes those keys', () => {
    const keys = keypad();
    expect(press('7', document.body, keys)).toBe(true);
    expect(keys.digit).toHaveBeenCalledWith(7);
    expect(press('Backspace', document.body, keys)).toBe(true);
    expect(keys.clear).toHaveBeenCalledOnce();
    expect(press('Enter', document.body, keys)).toBe(true);
    expect(keys.confirm).toHaveBeenCalledOnce();
  });

  it('leaves a key it does not act on to the focused control', () => {
    const keys = keypad();
    expect(press('x', button, keys)).toBe(false);
    expect(press('Enter', document.body, { ...keys, confirm: undefined })).toBe(false);
    expect(press('5', document.body, { confirm: keys.confirm })).toBe(false);
  });

  it('leaves keys typed outside the game alone', () => {
    const keys = keypad();
    expect(press('3', headerLink, keys)).toBe(false);
    expect(press('Enter', headerLink, keys)).toBe(false);
    expect(keys.digit).not.toHaveBeenCalled();
    expect(keys.confirm).not.toHaveBeenCalled();
  });

  it('takes no key while the game is not active', () => {
    const keys = keypad({ active: false });
    expect(press('3', document.body, keys)).toBe(false);
    expect(press('Enter', document.body, keys)).toBe(false);
    expect(keys.digit).not.toHaveBeenCalled();
  });

  it('confirms only with nothing in the game focused, by default', () => {
    const keys = keypad();
    expect(press('Enter', button, keys)).toBe(false);
    expect(keys.confirm).not.toHaveBeenCalled();
    // Digits still type from a focused button.
    expect(press('2', button, keys)).toBe(true);
  });

  it('confirms from a focused control in the game with enterFrom game', () => {
    const keys = keypad({ enterFrom: 'game' });
    expect(press('Enter', button, keys)).toBe(true);
    expect(keys.confirm).toHaveBeenCalledOnce();
  });

  it('confirms from the focused elements a test allows', () => {
    const keys = keypad({ enterFrom: (t) => !!t.closest('[data-spoon]') });
    expect(press('Enter', button, keys)).toBe(false);
    expect(press('Enter', spoon, keys)).toBe(true);
    expect(press('Enter', document.body, keys)).toBe(true);
    expect(keys.confirm).toHaveBeenCalledTimes(2);
  });

  it("passes other keys to the game's own handler", () => {
    const other = vi.fn((e: KeyboardEvent) => e.key === 'ArrowUp');
    expect(press('ArrowUp', document.body, { other })).toBe(true);
    expect(press('ArrowDown', document.body, { other })).toBe(false);
    // Without a digit handler a digit is another key too.
    expect(press('4', document.body, { other })).toBe(false);
    expect(other).toHaveBeenCalledTimes(3);
  });
});

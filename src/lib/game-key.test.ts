// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { gameKey } from './utils.js';

/** A keydown dispatched on `target`; its target stays set after dispatch. */
function keyOn(target: EventTarget): KeyboardEvent {
  const event = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true });
  target.dispatchEvent(event);
  return event;
}

describe('gameKey', () => {
  const game = document.createElement('div');
  const button = document.createElement('button');
  const headerLink = document.createElement('a');
  game.append(button);
  document.body.append(game, headerLink);

  it('takes keys typed on the page itself or inside the game', () => {
    expect(gameKey(keyOn(document.body), game)).toBe(true);
    expect(gameKey(keyOn(button), game)).toBe(true);
  });

  it('leaves keys of a control outside the game alone', () => {
    expect(gameKey(keyOn(headerLink), game)).toBe(false);
  });

  it('takes only page keys before the game element exists', () => {
    expect(gameKey(keyOn(document.body), undefined)).toBe(true);
    expect(gameKey(keyOn(button), undefined)).toBe(false);
  });
});

import { describe, expect, it } from 'vitest';
import { anyTouchOn, canStartDrag, isDragPointer, type Drag } from './dial-drag.js';

const press = (over: Partial<Parameters<typeof canStartDrag>[1]> = {}) => ({
  pointerId: 1,
  pointerType: 'mouse',
  button: 0,
  isPrimary: true,
  ...over,
});

describe('dragging a handle of the dial', () => {
  it('starts from the primary pointer with the main button, one drag at a time', () => {
    expect(canStartDrag(null, press())).toBe(true);
    expect(canStartDrag(null, press({ pointerType: 'touch' }))).toBe(true);
    expect(canStartDrag(null, press({ pointerType: 'pen' }))).toBe(true);
    // The right and the middle mouse button do not drag.
    expect(canStartDrag(null, press({ button: 2 }))).toBe(false);
    expect(canStartDrag(null, press({ button: 1 }))).toBe(false);
    // A second finger neither starts a drag nor takes over the one going.
    expect(canStartDrag(null, press({ pointerType: 'touch', isPrimary: false }))).toBe(false);
    const going: Drag = { hand: 'hour', pointerId: 1 };
    expect(canStartDrag(going, press({ pointerId: 2 }))).toBe(false);
    expect(canStartDrag(going, press())).toBe(false);
  });

  it('follows and ends only with the pointer that started it', () => {
    const going: Drag = { hand: 'minute', pointerId: 7 };
    expect(isDragPointer(going, { pointerId: 7 })).toBe(true);
    expect(isDragPointer(going, { pointerId: 8 })).toBe(false);
    expect(isDragPointer(null, { pointerId: 7 })).toBe(false);
  });

  it('blocks the scroll when any finger put down is on a handle, not only the first', () => {
    const onHandle = (t: { x: number }) => t.x > 10;
    expect(anyTouchOn([{ x: 1 }, { x: 20 }], onHandle)).toBe(true);
    expect(anyTouchOn([{ x: 1 }, { x: 2 }], onHandle)).toBe(false);
    expect(anyTouchOn([], onHandle)).toBe(false);
  });
});

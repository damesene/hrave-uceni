/**
 * Which pointer drags a handle of the clock dial (ClockDial). Pure, so the
 * rules are unit-tested: one drag at a time, tied to the pointer that started
 * it; only the primary pointer and, for a mouse, the main button start one.
 */

export type Hand = 'hour' | 'minute';

export interface Drag {
  hand: Hand;
  pointerId: number;
}

/** What a pointer event tells about its pointer. */
export interface PointerLike {
  pointerId: number;
  pointerType: string;
  button: number;
  isPrimary: boolean;
}

/** A press starts a drag only when none is going, from the primary pointer and the main button. */
export function canStartDrag(current: Drag | null, e: PointerLike): boolean {
  if (current) return false;
  if (!e.isPrimary) return false;
  // A mouse's right or middle button does not drag; touch and pen report button 0.
  return e.button === 0;
}

/** Moves and the end of a drag count only from the pointer that started it. */
export const isDragPointer = (current: Drag | null, e: Pick<PointerLike, 'pointerId'>): boolean =>
  current !== null && current.pointerId === e.pointerId;

/** Whether any of the touches that changed (a finger put down) is on a handle. */
export function anyTouchOn<T>(touches: ArrayLike<T>, onHandle: (touch: T) => boolean): boolean {
  for (let i = 0; i < touches.length; i++) if (onHandle(touches[i])) return true;
  return false;
}

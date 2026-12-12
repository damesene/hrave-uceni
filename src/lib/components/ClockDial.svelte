<script lang="ts" module>
  /** Hand colours, also used by the +/- buttons of each hand (ClockHand). */
  export const HOUR_COLOR = '#e11d48';
  export const MINUTE_COLOR = '#2563eb';
</script>

<script lang="ts">
  import {
    hourAngle,
    minuteAngle,
    pointAngle,
    polar,
    snapHour,
    snapMinutes,
    type Field,
  } from '#lib/games/world/clock.js';
  import {
    anyTouchOn,
    canStartDrag,
    isDragPointer,
    type Drag,
    type Hand,
  } from '#lib/games/world/dial-drag.js';

  /**
   * An analog clock face. With `onchange` the child sets it by dragging two
   * handles outside the face, one per hand, each on its own ring: the hour
   * handle on the inner ring, the minute handle on the outer one, so they
   * never cover each other. The hands themselves are not dragged.
   */
  interface Props {
    /** 0–23 or 1–12. */
    hours: number;
    minutes: number;
    /**
     * The hour hand moves on with the minutes like a real clock; false points it
     * exactly at the hour's numeral (the setting `clock-hour-follows`).
     */
    follows: boolean;
    /** Makes the clock settable: the new hour (1–12) and minutes after a drag (5-minute steps). */
    onchange?: (hours: number, minutes: number) => void;
    /** A settable clock that takes no drags for now (an answer shows); its layout stays. */
    locked?: boolean;
    /** Hands marked wrong after an answer (their handles show ✗), without the right time. */
    wrong?: readonly Field[];
    /** Shown in red or green after an answer. */
    status?: 'playing' | 'correct' | 'wrong';
    testid?: string;
  }

  let {
    hours,
    minutes,
    follows,
    onchange,
    locked = false,
    wrong = [],
    status = 'playing',
    testid,
  }: Props = $props();

  /** Face radius; the numbers, hands and handle rings are placed from it (SVG units). */
  const FACE = 100;
  /** The numerals sit on this ring; the hands end inside it, so every numeral stays readable. */
  const NUMERALS = 79;
  /** The minute hand ends just inside the numerals (its outlined cap included). */
  const MINUTE_HAND = 61;
  /** Clearly shorter (about 57 %) and wider than the minute hand. */
  const HOUR_HAND = 35;
  const HOUR_WIDTH = 18;
  const MINUTE_WIDTH = 5;
  /** The dotted lines to the handles start outside the rim. */
  const RIM = FACE + 5;
  /** The hour knob (white edge included) just clears the rim. */
  const HOUR_RING = 126;
  /** The knobs' radius, and while dragged. */
  const HANDLE = 19;
  const HANDLE_ACTIVE = 21;
  /**
   * Far enough out that the two knobs never touch, even when both hands point the
   * same way and one is dragged (radii and white edges: 19 + 1.5 + 21 + 1.5 = 43).
   */
  const MINUTE_RING = HOUR_RING + 43;
  /** A press this close to a handle's centre takes it (the nearer one wins); ≥ 48 px on a phone. */
  const HIT = 30;

  const settable = $derived(!!onchange);
  /** The settable clock leaves room for the rings; a shown one is just the face. */
  const half = $derived(settable ? MINUTE_RING + HANDLE_ACTIVE + 4 : FACE + 6);

  const hAngle = $derived(hourAngle({ hours, minutes }, follows));
  const mAngle = $derived(minuteAngle(minutes));
  const hourTip = $derived(polar(hAngle, HOUR_HAND));
  const minuteTip = $derived(polar(mAngle, MINUTE_HAND));
  const hourHandle = $derived(polar(hAngle, HOUR_RING));
  const hourRim = $derived(polar(hAngle, RIM));
  const minuteRim = $derived(polar(mAngle, RIM));
  const minuteHandle = $derived(polar(mAngle, MINUTE_RING));

  const NUMBERS = Array.from({ length: 12 }, (_, i) => {
    const n = i + 1;
    return { n, ...polar(n * 30, NUMERALS) };
  });
  const TICKS = Array.from({ length: 60 }, (_, i) => ({
    hour: i % 5 === 0,
    from: polar(i * 6, i % 5 === 0 ? 88 : 93),
    to: polar(i * 6, 97),
  }));

  let svg = $state<SVGSVGElement>();
  /** The drag going on, tied to the pointer that started it. */
  let drag = $state<Drag | null>(null);
  const dragging = $derived(drag?.hand ?? null);
  const live = $derived(settable && !locked);

  /** The pointer in SVG units, from the centre. */
  function local(e: { clientX: number; clientY: number }): { x: number; y: number } {
    const r = svg!.getBoundingClientRect();
    const scale = (half * 2) / r.width;
    return {
      x: (e.clientX - (r.left + r.width / 2)) * scale,
      y: (e.clientY - (r.top + r.height / 2)) * scale,
    };
  }

  function move(hand: Hand, p: { x: number; y: number }) {
    const angle = pointAngle(p.x, p.y);
    if (hand === 'hour') onchange?.(snapHour(angle, minutes, follows), minutes);
    else onchange?.(hours, snapMinutes(angle));
  }

  /** The handle a press at this point takes (the nearer one), or null away from both. */
  function handleAt(e: { clientX: number; clientY: number }): Hand | null {
    const p = local(e);
    const toHour = Math.hypot(p.x - hourHandle.x, p.y - hourHandle.y);
    const toMinute = Math.hypot(p.x - minuteHandle.x, p.y - minuteHandle.y);
    if (Math.min(toHour, toMinute) > HIT) return null;
    return toHour < toMinute ? 'hour' : 'minute';
  }

  function down(e: PointerEvent) {
    if (!live || !svg || !canStartDrag(drag, e)) return;
    const hand = handleAt(e);
    if (!hand) return;
    e.preventDefault();
    drag = { hand, pointerId: e.pointerId };
    svg.setPointerCapture(e.pointerId);
  }

  // A finger on a handle must not scroll the page. `touch-action` on SVG shapes is not
  // honoured everywhere, so a non-passive touchstart on a handle cancels the scroll;
  // a touch anywhere else on the clock still scrolls. Any finger put down counts.
  $effect(() => {
    if (!live || !svg) return;
    const el = svg;
    const onTouch = (e: TouchEvent) => {
      if (anyTouchOn(e.changedTouches, (t) => handleAt(t) !== null)) e.preventDefault();
    };
    el.addEventListener('touchstart', onTouch, { passive: false });
    return () => el.removeEventListener('touchstart', onTouch);
  });

  // Locked mid-drag (the answer was confirmed with a key): the drag ends.
  $effect(() => {
    if (!live) drag = null;
  });

  function dragMove(e: PointerEvent) {
    if (!drag || !isDragPointer(drag, e)) return;
    e.preventDefault();
    move(drag.hand, local(e));
  }

  /** Up, cancel or a lost capture of the dragging pointer ends the drag; other pointers do nothing. */
  function up(e: PointerEvent) {
    if (isDragPointer(drag, e)) drag = null;
  }
</script>

<svg
  bind:this={svg}
  class="dial"
  class:settable
  class:locked
  class:correct={status === 'correct'}
  class:wrong={status === 'wrong'}
  viewBox="{-half} {-half} {half * 2} {half * 2}"
  role="img"
  aria-label="Hodiny"
  data-testid={testid}
  data-hours={hours}
  data-minutes={minutes}
  data-follows={follows}
  onpointerdown={down}
  onpointermove={dragMove}
  onpointerup={up}
  onpointercancel={up}
  onlostpointercapture={up}
>
  {#if settable}
    <!-- The rings the handles travel on, in their hand's colour. -->
    <circle class="ring hour" r={HOUR_RING} />
    <circle class="ring minute" r={MINUTE_RING} />
  {/if}

  <circle class="face" r={FACE} />
  {#each TICKS as t, i (i)}
    <line class="tick" class:hour={t.hour} x1={t.from.x} y1={t.from.y} x2={t.to.x} y2={t.to.y} />
  {/each}
  {#each NUMBERS as { n, x, y } (n)}
    <text class="number" {x} {y} dy="0.35em">{n}</text>
  {/each}

  {#if settable}
    <!-- From the rim out, a dotted line in the hand's colour leads to its handle (never across the numerals). -->
    <line class="leash hour" x1={hourRim.x} y1={hourRim.y} x2={hourHandle.x} y2={hourHandle.y} />
    <line
      class="leash minute"
      x1={minuteRim.x}
      y1={minuteRim.y}
      x2={minuteHandle.x}
      y2={minuteHandle.y}
    />
  {/if}

  <!-- The short, wide hour hand under the long, thin minute hand: both show when they overlap. -->
  <line class="outline" x1="0" y1="0" x2={hourTip.x} y2={hourTip.y} stroke-width={HOUR_WIDTH + 4} />
  <line
    class="hand"
    data-testid="clock-hour-hand"
    x1="0"
    y1="0"
    x2={hourTip.x}
    y2={hourTip.y}
    stroke={HOUR_COLOR}
    stroke-width={HOUR_WIDTH}
  />
  <line
    class="outline"
    x1="0"
    y1="0"
    x2={minuteTip.x}
    y2={minuteTip.y}
    stroke-width={MINUTE_WIDTH + 3}
  />
  <line
    class="hand"
    data-testid="clock-minute-hand"
    x1="0"
    y1="0"
    x2={minuteTip.x}
    y2={minuteTip.y}
    stroke={MINUTE_COLOR}
    stroke-width={MINUTE_WIDTH}
  />
  <circle class="pin" r="6" />

  {#if settable}
    {#each [{ hand: 'hour', field: 'hours', at: hourHandle, color: HOUR_COLOR }, { hand: 'minute', field: 'minutes', at: minuteHandle, color: MINUTE_COLOR }] as const as h (h.hand)}
      {@const isWrong = wrong.includes(h.field)}
      <g
        class="handle"
        class:active={dragging === h.hand}
        class:mistake={isWrong}
        data-testid="clock-{h.hand}-handle"
        data-wrong={isWrong}
        transform="translate({h.at.x} {h.at.y})"
      >
        <circle class="hit" r={HIT} />
        <circle class="knob" r={dragging === h.hand ? HANDLE_ACTIVE : HANDLE} fill={h.color} />
        {#if isWrong}
          <!-- ✗ on a white disc: this hand is wrong (the right time is not shown). -->
          <circle class="mark-disc" r="10" />
          <path class="mark" d="M -4.5 -4.5 L 4.5 4.5 M 4.5 -4.5 L -4.5 4.5" />
        {:else}
          <circle class="grip" r="5" />
        {/if}
      </g>
    {/each}
  {/if}
</svg>

<style>
  /* A shown clock leaves room for the answer below it (the screen height less the
     rest of the game: nothing scrolls, fit.spec), also on short screens. */
  .dial {
    display: block;
    width: min(100%, clamp(160px, calc(100svh - 560px), 300px));
    aspect-ratio: 1;
    margin: 0 auto;
    user-select: none;
    -webkit-user-select: none;
  }

  /* Phones 401 to 719px wide have larger keys and forms than narrow ones (ClockWords,
     NumPad): the clock gives them more of the height. */
  @media (min-width: 401px) and (max-width: 719px) {
    .dial:not(.settable) {
      width: min(100%, clamp(160px, calc(100svh - 680px), 300px));
    }
  }

  /* Wide screens: the forms and the keypad sit under it in one column. */
  @media (min-width: 720px) {
    .dial:not(.settable) {
      width: min(100%, clamp(180px, calc(100svh - 590px), 300px));
    }
  }

  /* The settable clock keeps this size all round (also while an answer shows);
     the screen height less the rest of the game, so nothing scrolls (fit.spec). */
  .dial.settable {
    width: min(100%, clamp(280px, calc(100svh - 420px), 420px));
  }

  /* Wide screens put the hand buttons beside the clock, so it can grow (ClockGame). */
  @media (min-width: 720px) {
    .dial.settable {
      width: min(100%, clamp(280px, calc(100svh - 368px), 520px));
    }
  }

  .ring {
    fill: none;
    stroke-width: 2;
    stroke-dasharray: 3 7;
    stroke-linecap: round;
    opacity: 0.45;
  }

  .ring.hour,
  .leash.hour {
    stroke: var(--clock-hour-guide, #e11d48);
  }
  .ring.minute,
  .leash.minute {
    stroke: var(--clock-minute-guide, #2563eb);
  }

  /* On the night sky the guides are lighter and stronger, or they vanish. */
  :global(body.night) .dial {
    --clock-hour-guide: #fda4af;
    --clock-minute-guide: #93c5fd;
  }
  :global(body.night) .ring {
    stroke-width: 2.5;
    opacity: 0.9;
  }

  .face {
    fill: #ffffff;
    stroke: #334155;
    stroke-width: 5;
    transition: stroke 0.2s;
  }

  .dial.correct .face {
    stroke: #10b981;
  }
  .dial.wrong .face {
    stroke: #ef4444;
  }

  .tick {
    stroke: #94a3b8;
    stroke-width: 1.5;
  }

  .tick.hour {
    stroke: #334155;
    stroke-width: 3;
  }

  .number {
    font-family: var(--font-display);
    font-size: 19px;
    font-weight: 800;
    fill: #1e293b;
    text-anchor: middle;
  }

  .leash {
    stroke-width: 2.5;
    stroke-dasharray: 2 5;
    stroke-linecap: round;
  }

  .hand,
  .outline {
    stroke-linecap: round;
  }

  .outline {
    stroke: #ffffff;
  }

  .pin {
    fill: #1e293b;
    stroke: #ffffff;
    stroke-width: 2;
  }

  .handle {
    cursor: grab;
    /* A finger on a handle turns it; the page does not scroll or zoom. */
    touch-action: none;
  }

  .handle.active {
    cursor: grabbing;
  }

  .dial.locked .handle {
    cursor: default;
  }

  .hit {
    fill: transparent;
  }

  .knob {
    stroke: #ffffff;
    stroke-width: 3;
    filter: drop-shadow(0 2px 3px rgba(0, 0, 0, 0.3));
    transition: r 0.15s;
  }

  .grip {
    fill: #ffffff;
    pointer-events: none;
  }

  .mark-disc {
    fill: #ffffff;
    pointer-events: none;
  }

  .mark {
    stroke: #dc2626;
    stroke-width: 3;
    stroke-linecap: round;
    pointer-events: none;
  }

  .handle.mistake .knob {
    stroke: #dc2626;
    stroke-width: 4;
  }

  /* A phone on its side: the clock at the free height beside the words (ClockGame).
     The settable one has a definite width (no 100%): a percentage made its grid
     column as wide as a 300px clock, which took the words' room. Beside its hand
     buttons it leaves the words 200px, so the longest time ("tři čtvrtě na 10")
     takes two lines, not three, on a 640 × 360 phone (fit.spec). */
  @media (orientation: landscape) and (max-height: 500px) {
    .dial.settable {
      width: min(calc(100svh - 125px), calc(100vw - 366px));
    }
    .dial:not(.settable) {
      width: min(100%, calc(100svh - 170px));
    }
  }
</style>

<svelte:options namespace="svg" />

<script lang="ts">
  import { CAN_SIZE } from '../seeds.js';

  /**
   * The watering can (viewBox 0 0 120 90): its window shows the water as a
   * level rising from the bottom, a step per drop (`level` of CAN_SIZE), with a
   * gently wavy surface; an empty can shows no water. Small marks on the
   * window's side show the steps. Still: nothing moves.
   */
  let { level = 0 }: { level?: number } = $props();
  const uid = $props.id();

  /** The window's inside (x 39 to 77, y 43 to 75). */
  const LEFT = 39;
  const RIGHT = 77;
  const BOTTOM = 75;
  const HEIGHT = 32;

  const filled = $derived(Math.max(0, Math.min(CAN_SIZE, Math.round(level))));
  /** The surface's height: a full can reaches just under the window's top. */
  const top = $derived(BOTTOM - (HEIGHT - 2) * (filled / CAN_SIZE));
  /** The water: a wavy top edge (two soft waves) and the window's bottom. */
  const water = $derived(
    `M${LEFT - 1} ${top}` +
      `Q${LEFT + 9.5} ${top - 2.2} ${LEFT + 19} ${top}` +
      `T${RIGHT + 1} ${top}` +
      `V${BOTTOM + 1}H${LEFT - 1}Z`,
  );
  const marks = Array.from(
    { length: CAN_SIZE - 1 },
    (_, i) => BOTTOM - (HEIGHT - 2) * ((i + 1) / CAN_SIZE),
  );
</script>

<defs>
  <clipPath id="{uid}-window">
    <rect x={LEFT} y="43" width={RIGHT - LEFT} height={HEIGHT} rx="5" />
  </clipPath>
</defs>
<path d="M30 30Q60 4 90 30" fill="none" stroke="#0e7490" stroke-width="7" stroke-linecap="round" />
<path d="M86 52L112 26L116 30L94 62Z" fill="#0891b2" />
<ellipse cx="114" cy="27" rx="6" ry="3.5" fill="#0e7490" transform="rotate(-45 114 27)" />
<!-- The spout's mouth, found by the world wherever the can is held and tilted. -->
<circle cx="114" cy="27" r="0.5" fill="none" data-spout />
<rect x="22" y="30" width="72" height="54" rx="10" fill="#06b6d4" />
<rect x="22" y="30" width="72" height="9" rx="4" fill="#0891b2" />
<rect x="38" y="42" width="40" height="34" rx="6" fill="#ecfeff" />
<g clip-path="url(#{uid}-window)" data-water-level={filled}>
  {#if filled > 0}
    <path d={water} fill="#2563eb" data-testid="can-water" />
    <!-- The surface's light edge. -->
    <path
      d="M{LEFT + 2} {top + 1.6}Q{LEFT + 9.5} {top - 0.6} {LEFT + 19} {top + 1.6}T{RIGHT - 2} {top +
        1.6}"
      fill="none"
      stroke="#93c5fd"
      stroke-width="1.6"
      stroke-linecap="round"
    />
  {/if}
</g>
{#each marks as y (y)}
  <path d="M{RIGHT - 5} {y}H{RIGHT - 1}" stroke="#0e7490" stroke-width="1.2" opacity="0.45" />
{/each}
<path d="M26 44V74" stroke="#ffffff" stroke-width="3" stroke-linecap="round" opacity="0.5" />

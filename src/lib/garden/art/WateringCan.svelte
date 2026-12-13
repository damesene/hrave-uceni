<svelte:options namespace="svg" />

<script lang="ts">
  import { CAN_SIZE } from '../seeds.js';

  /**
   * The watering can (viewBox 0 0 120 90): its window shows the water, a
   * segment per drop (`level` of CAN_SIZE). Still: nothing moves.
   */
  let { level = 0 }: { level?: number } = $props();
  const segment = 40 / CAN_SIZE;
</script>

<path d="M30 30Q60 4 90 30" fill="none" stroke="#0e7490" stroke-width="7" stroke-linecap="round" />
<path d="M86 52L112 26L116 30L94 62Z" fill="#0891b2" />
<ellipse cx="114" cy="27" rx="6" ry="3.5" fill="#0e7490" transform="rotate(-45 114 27)" />
<rect x="22" y="30" width="72" height="54" rx="10" fill="#06b6d4" />
<rect x="22" y="30" width="72" height="9" rx="4" fill="#0891b2" />
<rect x="38" y="42" width="40" height="34" rx="6" fill="#ecfeff" />
{#each Array.from({ length: CAN_SIZE }, (_, i) => i) as i (i)}
  <rect
    x={39 + i * segment}
    y="43"
    width={segment - 1}
    height="32"
    rx="3"
    fill={i < level ? '#2563eb' : '#cffafe'}
    data-drop={i < level ? 'full' : 'empty'}
  />
{/each}
<path d="M26 44V74" stroke="#ffffff" stroke-width="3" stroke-linecap="round" opacity="0.5" />

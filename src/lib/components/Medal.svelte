<script lang="ts">
  import type { Reaction } from '#lib/data/scoring.js';

  /** A drawn medal on its ribbon (the done screen; the owl stands on it). Decorative. */
  let { kind }: { kind: Reaction } = $props();

  const COLOURS: Record<Reaction, [string, string, string]> = {
    gold: ['#f59e0b', '#fcd34d', '#fff7d6'],
    silver: ['#94a3b8', '#e2e8f0', '#ffffff'],
    bronze: ['#c2410c', '#fdba74', '#ffedd5'],
  };
  const [rim, face, star] = $derived(COLOURS[kind]);

  const STAR = (() => {
    let d = '';
    for (let i = 0; i < 10; i++) {
      const a = ((-90 + i * 36) * Math.PI) / 180;
      const r = i % 2 ? 4.4 : 10;
      d += `${i ? 'L' : 'M'}${(32 + r * Math.cos(a)).toFixed(2)} ${(54.5 + r * Math.sin(a)).toFixed(2)}`;
    }
    return `${d}Z`;
  })();
</script>

<svg class="medal" viewBox="0 0 64 80" aria-hidden="true" focusable="false" data-medal={kind}>
  <path d="M16 0H29L38 32H25Z" fill="#3b82f6" />
  <path d="M48 0H35L26 32H39Z" fill="#ef4444" />
  <circle cx="32" cy="54" r="23" fill={rim} />
  <circle cx="32" cy="54" r="17" fill={face} />
  <path d={STAR} fill={star} />
</svg>

<style>
  /* The medal's disc about 60px across, under the owl. */
  .medal {
    display: block;
    width: 84px;
    height: 105px;
  }
</style>

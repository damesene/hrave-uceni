<script lang="ts">
  import { getTimerIcon, type ScoringMode } from '#lib/data/scoring.js';
  import { timer } from '#lib/state/timer.svelte.js';

  interface Props {
    mode: ScoringMode;
    total?: number;
  }

  let { mode, total }: Props = $props();

  $effect(() => {
    timer.icon = getTimerIcon(mode, timer.seconds, total);
    return () => (timer.icon = '');
  });
</script>

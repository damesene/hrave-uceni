<script lang="ts">
  import { timerSeconds } from '#lib/stores/timer.js';
  import { getTimerIcon, type ScoringMode } from '#lib/data/scoring.js';
  import { setTimerIcon } from '#lib/stores/timer.js';

  interface Props {
    mode: ScoringMode;
    total?: number;
  }

  let { mode, total }: Props = $props();

  $effect(() => {
    setTimerIcon(getTimerIcon(mode, $timerSeconds, total));
    return () => setTimerIcon('');
  });
</script>

<script lang="ts">
  import { timerSeconds } from '$lib/stores/timer';
  import { getTimerIcon, type ScoringMode } from '$lib/data/scoring';
  import { setTimerIcon } from '$lib/stores/timer';

  interface Props {
    mode: ScoringMode;
  }

  let { mode }: Props = $props();

  $effect(() => {
    setTimerIcon(getTimerIcon(mode, $timerSeconds));
    return () => setTimerIcon('');
  });
</script>

<script lang="ts">
  import { goto } from '$app/navigation';
  import GameDone from '#lib/components/GameDone.svelte';
  import { resultSummary } from '#lib/data/scoring.js';
  import { routes } from '#lib/routes.js';
  import type { PageProps } from './$types';

  let { data }: PageProps = $props();

  const menu = $derived(routes.english.wordSet(data.grade, data.wordSetId));
</script>

<!-- "Play again" restarts the game named in the URL; an older URL without one only has the menu. -->
<GameDone
  summary={resultSummary(data.result)}
  exitLabel="📋 Výběr her"
  onrestart={data.game
    ? () => goto(routes.english.game(data.grade, data.wordSetId, data.game!))
    : undefined}
  onexit={() => goto(menu)}
/>

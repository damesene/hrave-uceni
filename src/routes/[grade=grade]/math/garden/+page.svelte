<script lang="ts">
  import { goto } from '$app/navigation';
  import GardenDone from '#lib/components/GardenDone.svelte';
  import ProblemsGame from '#lib/components/ProblemsGame.svelte';
  import { GARDEN_VARIANT } from '#lib/garden/practice.js';
  import { problemRoundsOf } from '#lib/games/practice.js';
  import { routes } from '#lib/routes.js';
  import { gardenSession } from '#lib/state/garden.svelte.js';
  import type { PageProps } from './$types';

  let { data }: PageProps = $props();
  // One round per page ({#key grade} in SubjectLayout).
  // svelte-ignore state_referenced_locally
  const session = gardenSession(data.grade, 'math', data.weed);
  const rounds = problemRoundsOf(session.run.items.map((i) => i.play));
  const back = () => goto(routes.garden(data.grade));
</script>

{#if session.end}
  <GardenDone end={session.end} onback={back} />
{:else}
  <ProblemsGame {rounds} recordAs={GARDEN_VARIANT} onfinish={session.finish} onexit={back} />
{/if}

<script lang="ts">
  import { goto } from '$app/navigation';
  import GardenDone from '#lib/components/GardenDone.svelte';
  import Quiz from '#lib/components/Quiz.svelte';
  import { GARDEN_VARIANT } from '#lib/garden/practice.js';
  import { quizRounds } from '#lib/games/practice.js';
  import { routes } from '#lib/routes.js';
  import { gardenSession } from '#lib/state/garden.svelte.js';
  import type { PageProps } from './$types';

  let { data }: PageProps = $props();
  // One round per page: the grade and its words do not change under it.
  // svelte-ignore state_referenced_locally
  const session = gardenSession(data.grade, 'english', data.weed, data.words);
  const rounds = $derived(
    quizRounds(
      session.run.items.map((i) => i.play),
      data.words,
    ),
  );
</script>

{#if session.end}
  <GardenDone end={session.end} onback={() => goto(routes.garden(data.grade))} />
{:else}
  <Quiz words={data.words} {rounds} recordAs={GARDEN_VARIANT} onfinish={session.finish} />
{/if}

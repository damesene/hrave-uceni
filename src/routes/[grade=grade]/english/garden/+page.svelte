<script lang="ts">
  import { goto } from '$app/navigation';
  import GardenDone from '#lib/components/GardenDone.svelte';
  import Quiz from '#lib/components/Quiz.svelte';
  import { quizRounds } from '#lib/games/practice.js';
  import { routes } from '#lib/routes.js';
  import { weedSession } from '#lib/state/garden.svelte.js';
  import type { PageProps } from './$types';

  let { data }: PageProps = $props();
  // One round per page: the grade and its words do not change under it.
  // svelte-ignore state_referenced_locally
  const session = weedSession(data.grade, data.weed);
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
  <Quiz words={data.words} {rounds} recordAs={session.variant} onfinish={session.finish} />
{/if}

<script lang="ts">
  import { goto } from '$app/navigation';
  import PracticeDone from '#lib/components/PracticeDone.svelte';
  import Quiz from '#lib/components/Quiz.svelte';
  import { quizRounds } from '#lib/games/practice.js';
  import { routes } from '#lib/routes.js';
  import { practiceSession } from '#lib/state/practice.svelte.js';
  import type { PageProps } from './$types';

  let { data }: PageProps = $props();
  // One session per page: the grade and its words do not change under it.
  // svelte-ignore state_referenced_locally
  const session = practiceSession(data.grade, 'english', data.words);
  const rounds = $derived(
    quizRounds(
      session.run.items.map((i) => i.play),
      data.words,
    ),
  );
  const leave = () => goto(routes.me(data.grade));
</script>

{#if session.end}
  <PracticeDone
    result={session.end.result}
    better={session.end.better}
    onagain={session.end.more ? session.again : undefined}
    onexit={leave}
  />
{:else}
  {#key session.run}
    <Quiz words={data.words} {rounds} onfinish={session.finish} />
  {/key}
{/if}

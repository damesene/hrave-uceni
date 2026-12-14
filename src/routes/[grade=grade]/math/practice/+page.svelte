<script lang="ts">
  import { goto } from '$app/navigation';
  import PracticeDone from '#lib/components/PracticeDone.svelte';
  import ProblemsGame from '#lib/components/ProblemsGame.svelte';
  import { problemRoundsOf } from '#lib/games/practice.js';
  import { routes } from '#lib/routes.js';
  import { practiceSession } from '#lib/state/practice.svelte.js';
  import type { PageProps } from './$types';

  let { data }: PageProps = $props();
  // One session per page: the grade does not change under it ({#key grade} in SubjectLayout).
  // svelte-ignore state_referenced_locally
  const session = practiceSession(data.grade, 'math');
  const rounds = $derived(problemRoundsOf(session.run.items.map((i) => i.play)));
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
    <ProblemsGame {rounds} onfinish={session.finish} onexit={leave} />
  {/key}
{/if}

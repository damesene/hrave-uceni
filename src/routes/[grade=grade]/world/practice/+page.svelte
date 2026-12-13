<script lang="ts">
  import { goto } from '$app/navigation';
  import ClockGame from '#lib/components/ClockGame.svelte';
  import PracticeDone from '#lib/components/PracticeDone.svelte';
  import { clockRoundsOf } from '#lib/games/practice.js';
  import { routes } from '#lib/routes.js';
  import { practiceSession } from '#lib/state/practice.svelte.js';
  import { subjectSettings } from '#lib/state/settings.svelte.js';
  import type { PageProps } from './$types';

  let { data }: PageProps = $props();
  const settings = $derived(subjectSettings(data.grade, 'world'));
  // One session per page: the grade does not change under it ({#key grade} in SubjectLayout).
  // svelte-ignore state_referenced_locally
  const session = practiceSession(data.grade, 'world');
  // A time of each kind, drawn once per round played.
  const rounds = $derived(
    clockRoundsOf(
      session.run.items.map((i) => i.play),
      Math.random,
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
    <ClockGame
      {rounds}
      follows={settings.get('clock-hour-follows')}
      wording={settings.get('clock-wording')}
      onfinish={session.finish}
      onexit={leave}
    />
  {/key}
{/if}

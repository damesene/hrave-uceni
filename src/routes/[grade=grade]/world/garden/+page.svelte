<script lang="ts">
  import { goto } from '$app/navigation';
  import ClockGame from '#lib/components/ClockGame.svelte';
  import GardenDone from '#lib/components/GardenDone.svelte';
  import { GARDEN_VARIANT } from '#lib/garden/practice.js';
  import { clockRoundsOf } from '#lib/games/practice.js';
  import { routes } from '#lib/routes.js';
  import { gardenSession } from '#lib/state/garden.svelte.js';
  import { subjectSettings } from '#lib/state/settings.svelte.js';
  import type { PageProps } from './$types';

  let { data }: PageProps = $props();
  const settings = $derived(subjectSettings(data.grade, 'world'));
  // One round per page ({#key grade} in SubjectLayout).
  // svelte-ignore state_referenced_locally
  const session = gardenSession(data.grade, 'world', data.weed);
  // A time of each kind, drawn once.
  const rounds = clockRoundsOf(
    session.run.items.map((i) => i.play),
    Math.random,
  );
  const back = () => goto(routes.garden(data.grade));
</script>

{#if session.end}
  <GardenDone end={session.end} onback={back} />
{:else}
  <ClockGame
    {rounds}
    recordAs={GARDEN_VARIANT}
    follows={settings.get('clock-hour-follows')}
    wording={settings.get('clock-wording')}
    onfinish={session.finish}
    onexit={back}
  />
{/if}

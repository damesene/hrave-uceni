<script lang="ts">
  import { goto } from '$app/navigation';
  import WateringRound from '#lib/components/WateringRound.svelte';
  import { mixedQuestions } from '#lib/games/practice.js';
  import { routes } from '#lib/routes.js';
  import { wateringEnd } from '#lib/state/garden.js';
  import { wateringSession } from '#lib/state/garden.svelte.js';
  import { subjectSettings } from '#lib/state/settings.svelte.js';
  import type { PageProps } from './$types';

  let { data }: PageProps = $props();
  const settings = $derived(subjectSettings(data.grade, 'world'));
  // One round per page: its questions are drawn once, at the start.
  // svelte-ignore state_referenced_locally
  const session = wateringSession(data.grade, data.words);
  // svelte-ignore state_referenced_locally
  const questions = mixedQuestions(session.run.items, data.words, Math.random);
  const back = () => goto(routes.garden(data.grade));
  // The round ends on the world at the bed, the can filled (by right answers only).
  const finish = () => goto(wateringEnd(data.grade));
</script>

<svelte:head>
  <title>Hravé učení: zalévání</title>
</svelte:head>

<div class="page" data-testid="garden-watering">
  <WateringRound
    {questions}
    words={data.words}
    water={session.run.water}
    follows={settings.get('clock-hour-follows')}
    wording={settings.get('clock-wording')}
    onfinish={finish}
    onexit={back}
  />
</div>

<style>
  .page {
    max-width: 720px;
    margin: 0 auto;
    color: var(--text);
  }
</style>

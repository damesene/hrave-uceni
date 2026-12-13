<script lang="ts">
  import { goto } from '$app/navigation';
  import GardenDone from '#lib/components/GardenDone.svelte';
  import WateringRound from '#lib/components/WateringRound.svelte';
  import { mixedQuestions } from '#lib/games/practice.js';
  import { routes } from '#lib/routes.js';
  import { wateringSession } from '#lib/state/garden.svelte.js';
  import { subjectSettings } from '#lib/state/settings.svelte.js';
  import { formatTimer, timer } from '#lib/state/timer.svelte.js';
  import type { PageProps } from './$types';

  let { data }: PageProps = $props();
  const settings = $derived(subjectSettings(data.grade, 'world'));
  // One round per page: its questions are drawn once, at the start.
  // svelte-ignore state_referenced_locally
  const session = wateringSession(data.grade, data.words);
  // svelte-ignore state_referenced_locally
  const questions = mixedQuestions(session.run.items, data.words, Math.random);
  const back = () => goto(routes.garden(data.grade));
</script>

<svelte:head>
  <title>Hravé učení: zalévání</title>
</svelte:head>

<div class="page" data-testid="garden-watering">
  <header class="top">
    <a
      class="btn btn-secondary btn-sm"
      href={routes.garden(data.grade)}
      aria-label="Zpět do zahrádky"
      data-testid="watering-back"
    >
      ⬅<span class="back-text">&nbsp;Zahrádka</span>
    </a>
    <h1>💧 Zalévání</h1>
    <!-- The round's time: "Můj pokrok" has no subject header to carry it. -->
    {#if timer.visible}
      <span class="time" data-testid="header-timer">⏱ {formatTimer(timer.seconds)}</span>
    {/if}
  </header>
  {#if session.end}
    <GardenDone end={session.end} onback={back} />
  {:else}
    <WateringRound
      {questions}
      words={data.words}
      follows={settings.get('clock-hour-follows')}
      wording={settings.get('clock-wording')}
      onfinish={session.finish}
      onexit={back}
    />
  {/if}
</div>

<style>
  .page {
    max-width: 720px;
    margin: 0 auto;
    padding: 12px 16px 32px;
    color: var(--text);
  }
  /* Room on the right for the menu button (fixed, 44px). */
  .top {
    display: flex;
    align-items: center;
    gap: 10px;
    padding-right: 52px;
    margin-bottom: 12px;
  }
  h1 {
    flex: 1;
    min-width: 0;
    font-family: var(--font-display);
    font-size: var(--fs-2xl);
    line-height: 1.2;
    text-align: center;
    white-space: nowrap;
  }
  .time {
    min-height: 32px;
    padding: 4px 10px;
    border-radius: var(--radius-pill);
    background: var(--card-solid);
    border: 2px solid var(--border);
    font-family: var(--font-display);
    font-size: var(--fs-sm);
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  @media (max-width: 420px) {
    .page {
      padding: 10px 10px 28px;
    }
    h1 {
      font-size: var(--fs-xl);
    }
    /* Phones: the way back is an arrow alone, so the title stays on one line. */
    .back-text {
      display: none;
    }
  }
</style>

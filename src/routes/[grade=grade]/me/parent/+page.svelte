<script lang="ts">
  import { goto } from '$app/navigation';
  import { onDestroy } from 'svelte';
  import type { PageProps } from './$types';
  import Feedback from '#lib/components/Feedback.svelte';
  import LandingScene from '#lib/components/LandingScene.svelte';
  import ParentGate from '#lib/components/parent/ParentGate.svelte';
  import ParentHistory from '#lib/components/parent/ParentHistory.svelte';
  import ParentItems from '#lib/components/parent/ParentItems.svelte';
  import { gradeSubjects } from '#lib/curriculum/index.js';
  import { parentNames } from '#lib/parent-names.js';
  import { applyParentAction } from '#lib/progress/apply.js';
  import { dayOf } from '#lib/progress/batch.js';
  import {
    emptyProgress,
    type HistoryFile,
    type ParentActionKind,
    type ProgressFile,
  } from '#lib/progress/files.js';
  import {
    dayBefore,
    durationWords,
    knownWordsByWeek,
    lastDays,
    totals,
  } from '#lib/progress/parent.js';
  import { routes } from '#lib/routes.js';
  import { account } from '#lib/state/account.svelte.js';
  import {
    changeItem,
    loadParentMonth,
    lockParent,
    unlockParent,
    type ParentFailure,
  } from '#lib/state/parent-api.js';

  /**
   * The parent view (accounts plan, A5, A19, F3). Nothing is requested until
   * the parent opens it: the unlock (the PIN, or the "Pro rodiče" step), then
   * this month with progress.json, and the month before only when the last 30
   * days reach into it; "Starší" loads one month more. Leaving forgets the
   * unlock (the token is in memory only).
   */
  let { data }: PageProps = $props();

  const profile = $derived(account.profile);
  const names = $derived(parentNames(data.categories));
  const subjects = $derived(gradeSubjects(data.grade));

  type Phase = 'gate' | 'loading' | 'ready';
  let phase = $state<Phase>('gate');
  let busy = $state(false);
  let message = $state<string | null>(null);
  let needsPin = $state(account.profile?.pin ?? false);

  let now = $state(Date.now());
  let days = $state<string[]>([]);
  let histories = $state.raw<HistoryFile[]>([]);
  let broken = $state<string[]>([]);
  let loadedMonths = $state<string[]>([]);
  let progress = $state.raw<ProgressFile | null>(null);
  let olderBusy = $state(false);
  let olderFailed = $state(false);

  onDestroy(lockParent);

  const today = $derived(dayOf(new Date(now).toISOString()));
  const calendar = $derived(lastDays(days, today));
  const from = $derived(dayBefore(today, 29));
  const sum = $derived(totals(histories, from));
  const playedDays = $derived(calendar.filter((d) => d.played).length);
  const weeks = $derived(progress ? knownWordsByWeek(progress, new Date(now)) : []);
  const weekMax = $derived(Math.max(1, ...weeks.map((w) => w.known)));
  const hasEnglish = $derived(subjects.some((s) => s.id === 'english'));
  /** The month of the newest day played before the oldest month loaded, if any. */
  const olderMonth = $derived.by(() => {
    const oldest = loadedMonths.at(-1);
    if (!oldest) return null;
    const before = days.filter((d) => d < `${oldest}-01`);
    return before.length ? before.at(-1)!.slice(0, 7) : null;
  });

  const plural = (n: number, [one, few, many]: readonly [string, string, string]) =>
    `${n} ${n === 1 ? one : n >= 2 && n <= 4 ? few : many}`;

  const FAILURES: Record<ParentFailure, string> = {
    locked: 'Přehled se po čase sám zamkl. Otevřete ho znovu.',
    offline: 'Teď se přehled nedá načíst. Zkuste to za chvíli.',
    'logged-out': '',
  };

  function failed(failure: ParentFailure) {
    if (failure === 'logged-out') {
      goto(routes.gradeHome(data.grade));
      return;
    }
    message = FAILURES[failure];
    phase = 'gate';
  }

  function addMonth(month: string, list: HistoryFile[], bad: string[]) {
    histories = [...histories.filter((h) => !h.day.startsWith(month)), ...list];
    broken = [...broken.filter((d) => !d.startsWith(month)), ...bad];
    loadedMonths = [...new Set([...loadedMonths, month])].sort().reverse();
  }

  async function load() {
    phase = 'loading';
    now = Date.now();
    const month = today.slice(0, 7);
    const first = await loadParentMonth(data.grade, month, true);
    if (typeof first === 'string') return failed(first);
    days = first.days;
    progress = first.progress ?? emptyProgress(data.grade, new Date(now).toISOString());
    histories = [];
    broken = [];
    loadedMonths = [];
    addMonth(month, first.histories, first.broken);
    // The last 30 days reach into the month before: that month too, when a day of it was played.
    const before = from.slice(0, 7);
    if (before < month && days.some((d) => d >= from && d.startsWith(before))) {
      const second = await loadParentMonth(data.grade, before, false);
      if (typeof second === 'string') return failed(second);
      addMonth(before, second.histories, second.broken);
    }
    message = null;
    phase = 'ready';
  }

  async function unlock(pin?: string) {
    busy = true;
    const result = await unlockParent(pin);
    busy = false;
    if (result === 'ok') return load();
    if (result === 'logged-out') return failed('logged-out');
    if (result === 'pin') {
      needsPin = true;
      message = null;
      return;
    }
    message =
      result === 'wrong'
        ? 'PIN nesedí. Zkuste to znovu.'
        : result === 'wait'
          ? 'Příliš mnoho pokusů. Zkuste to za minutu.'
          : 'Teď se přehled nedá otevřít. Zkuste to za chvíli.';
  }

  async function older() {
    const month = olderMonth;
    if (!month || olderBusy) return;
    olderBusy = true;
    olderFailed = false;
    const result = await loadParentMonth(data.grade, month, false);
    olderBusy = false;
    if (result === 'locked' || result === 'logged-out') return failed(result);
    if (result === 'offline') {
      olderFailed = true;
      return;
    }
    days = result.days;
    addMonth(month, result.histories, result.broken);
  }

  async function change(key: string, action: ParentActionKind): Promise<boolean> {
    const result = await changeItem(data.grade, key, action);
    if (result === 'locked' || result === 'logged-out') {
      failed(result);
      return false;
    }
    if (result === 'offline') return false;
    if (progress) progress = applyParentAction(progress, result.action);
    return true;
  }

  /** "7. 12.", the Monday a week starts. */
  const weekLabel = (d: Date) => `${d.getDate()}. ${d.getMonth() + 1}.`;
  const dayNumber = (day: string) => Number(day.slice(8, 10));
  const printDate = $derived(
    new Date(now).toLocaleDateString('cs-CZ', {
      day: 'numeric',
      month: 'numeric',
      year: 'numeric',
    }),
  );
</script>

<svelte:head>
  <title>Hravé učení: pro rodiče</title>
</svelte:head>

<LandingScene prompt="">
  {#snippet owl()}{/snippet}
  {#snippet top()}
    <a
      class="btn btn-secondary btn-sm back no-print"
      href={routes.me(data.grade)}
      data-testid="parent-back"
    >
      ⬅ Můj pokrok
    </a>
  {/snippet}
  {#if profile}
    <div class="parent" data-testid="parent">
      {#if phase === 'gate'}
        <ParentGate
          pin={needsPin}
          name={profile.name}
          login={profile.login}
          {busy}
          {message}
          onunlock={unlock}
        />
      {:else if phase === 'loading'}
        <p class="loading glass" data-testid="parent-loading">Načítá se…</p>
      {:else}
        <header class="head glass no-print">
          <h2>Přehled pro rodiče: {profile.name}</h2>
          {#if progress}
            <button
              class="btn btn-secondary btn-sm"
              onclick={() => window.print()}
              data-testid="parent-print"
            >
              🖨️ Vytisknout seznam na procvičení
            </button>
          {/if}
        </header>
        <h2 class="print-only">Na procvičení: {profile.name}, {printDate}</h2>

        <section class="days glass no-print" data-testid="parent-days">
          <h3>Posledních 30 dní</h3>
          <ol class="calendar" aria-label="Dny, kdy se hrálo">
            {#each calendar as d (d.day)}
              <li
                class="cell"
                class:played={d.played}
                data-testid="parent-calendar-day"
                data-played={d.played}
                title={d.day}
              >
                <span class="dot" aria-hidden="true"></span>
                <span class="num">{dayNumber(d.day)}.</span>
                <span class="sr">{d.played ? 'hrálo se' : ''}</span>
              </li>
            {/each}
          </ol>
          <p class="sum" data-testid="parent-totals">
            {plural(playedDays, ['den', 'dny', 'dní'])} s hrou · {plural(sum.games, [
              'hra',
              'hry',
              'her',
            ])} · {durationWords(sum.seconds)}
          </p>
        </section>

        {#if progress}
          <ParentItems {progress} {names} {subjects} {now} onchange={change} />
        {/if}

        {#if hasEnglish && weeks.length}
          <section class="weeks glass no-print" data-testid="parent-weeks">
            <h3>Vývoj: kolik slovíček umí</h3>
            <ol class="bars">
              {#each weeks as w (w.start.getTime())}
                <li class="week" data-testid="parent-week" data-known={w.known}>
                  <span class="count">{w.known}</span>
                  <span class="track" aria-hidden="true">
                    <span class="bar" style:height="{(w.known / weekMax) * 100}%"></span>
                  </span>
                  <span class="label">{weekLabel(w.start)}</span>
                </li>
              {/each}
            </ol>
            <p class="note">Slovíčka, která umí teď, podle týdne (od pondělí), kdy je zvládla.</p>
          </section>
        {/if}

        <ParentHistory {histories} {broken} {names} />
        {#if olderMonth}
          <div class="older no-print">
            <button
              class="btn btn-secondary"
              onclick={older}
              disabled={olderBusy}
              data-testid="parent-older"
            >
              Starší měsíc
            </button>
            {#if olderFailed}
              <Feedback kind="info" text="Teď se to nedá načíst. Zkuste to za chvíli." />
            {/if}
          </div>
        {/if}
      {/if}
    </div>
  {/if}
</LandingScene>

<style>
  .back {
    margin-top: 8px;
  }

  .parent {
    grid-column: 1 / -1;
    justify-self: center;
    width: 100%;
    max-width: 640px;
    margin-top: 12px;
    display: flex;
    flex-direction: column;
    gap: 10px;
    color: var(--text);
  }

  .loading,
  .head,
  .days,
  .weeks {
    border-radius: var(--radius-lg);
    padding: 12px 14px;
  }
  .loading {
    text-align: center;
    font-weight: 700;
  }

  .head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }
  h2 {
    font-family: var(--font-display);
    font-size: var(--fs-xl);
    line-height: 1.2;
    overflow-wrap: anywhere;
  }
  h3 {
    font-family: var(--font-display);
    font-size: var(--fs-lg);
    line-height: 1.2;
  }

  .calendar {
    list-style: none;
    display: grid;
    grid-template-columns: repeat(10, minmax(0, 1fr));
    gap: 6px 2px;
    margin-top: 8px;
  }
  .cell {
    display: grid;
    justify-items: center;
    gap: 2px;
  }
  .dot {
    width: 16px;
    height: 16px;
    border-radius: 50%;
    border: 2px solid var(--border-strong);
  }
  .played .dot {
    background: var(--accent);
    border-color: var(--accent);
  }
  .num {
    font-size: var(--fs-xs);
    font-weight: 700;
    color: var(--text-light);
  }
  .sr {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
  .sum {
    margin-top: 8px;
    font-weight: 800;
  }

  .bars {
    list-style: none;
    display: grid;
    grid-template-columns: repeat(6, minmax(0, 1fr));
    gap: 8px;
    margin-top: 8px;
  }
  .week {
    display: grid;
    justify-items: center;
    gap: 2px;
  }
  .count {
    font-weight: 800;
  }
  .track {
    width: 100%;
    max-width: 40px;
    height: 80px;
    display: flex;
    align-items: flex-end;
    border-bottom: 2px solid var(--border-strong);
  }
  .bar {
    width: 100%;
    min-height: 2px;
    border-radius: var(--radius-sm) var(--radius-sm) 0 0;
    background: var(--accent);
  }
  .label {
    font-size: var(--fs-xs);
    font-weight: 700;
    color: var(--text-light);
    text-align: center;
  }
  .note {
    margin-top: 6px;
    font-size: var(--fs-sm);
    color: var(--text-light);
    font-weight: 600;
  }

  .older {
    display: grid;
    justify-items: center;
    gap: 6px;
    padding-bottom: 8px;
  }

  .print-only {
    display: none;
  }
  @media print {
    .print-only {
      display: block;
    }
  }
</style>

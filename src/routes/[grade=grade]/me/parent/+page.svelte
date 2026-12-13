<script lang="ts">
  import { plural } from '#lib/czech.js';
  import { goto } from '$app/navigation';
  import { onDestroy } from 'svelte';
  import type { PageProps } from './$types';
  import Feedback from '#lib/components/Feedback.svelte';
  import LandingScene from '#lib/components/LandingScene.svelte';
  import ParentAcorns from '#lib/components/parent/ParentAcorns.svelte';
  import ParentGate from '#lib/components/parent/ParentGate.svelte';
  import ParentHistory from '#lib/components/parent/ParentHistory.svelte';
  import ParentItems from '#lib/components/parent/ParentItems.svelte';
  import { SUBJECTS } from '#lib/curriculum/games.js';
  import { gradeSubjects } from '#lib/curriculum/index.js';
  import { parentLines } from '#lib/economy/parent-acorns.js';
  import { parentNames } from '#lib/parent-names.js';
  import { withStoredItems } from '#lib/progress/apply.js';
  import { dayOf } from '#lib/progress/batch.js';
  import {
    emptyProgress,
    type HistoryFile,
    type LedgerEntry,
    type ParentActionKind,
    type ProgressFile,
  } from '#lib/progress/files.js';
  import {
    dayBefore,
    durationWords,
    knownWordsByWeek,
    lastDays,
    localDay,
    playedDays,
    totals,
    utcDaysFor,
  } from '#lib/progress/parent.js';
  import { routes } from '#lib/routes.js';
  import { account } from '#lib/state/account.svelte.js';
  import {
    changeAcorns,
    changeItems,
    loadParentMonth,
    MAX_CHANGE_ITEMS,
    lockParent,
    unlockParent,
    type ParentFailure,
  } from '#lib/state/parent-api.js';

  /**
   * The parent view (accounts plan, A5, A19, F3). Nothing is requested until
   * the parent opens it: the unlock (the PIN, or the "Pro rodiče" step), then
   * this month with progress.json, and the month before only when the last 30
   * days reach into it; "Starší" loads one month more. Leaving forgets the
   * unlock (the token is in memory only). Days are the child's local days
   * (the device's time zone); the files stay named by UTC day. The history
   * is the account's, every grade; "Co nejde" groups rows by this grade's
   * units (a word it lacks under "Ostatní slovíčka") and lists the subjects
   * this grade has first, then any other with something to practise.
   */
  let { data }: PageProps = $props();

  const profile = $derived(account.profile);
  const names = $derived(parentNames(data.categories, data.grade));
  const subjects = $derived(gradeSubjects(data.grade));
  /** "Co nejde": the grade's subjects, then the others (items played in another grade). */
  const itemSubjects = $derived([
    ...subjects,
    ...SUBJECTS.filter((s) => !subjects.some((own) => own.id === s.id)),
  ]);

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
  /** Items "Umí to" did not store (the API answered null for them). */
  let notStored = $state(0);

  onDestroy(lockParent);

  const today = $derived(localDay(now));
  const from = $derived(dayBefore(today, 29));
  // A broken file's day (UTC) still counts as played: its games cannot be placed.
  const calendar = $derived(lastDays([...playedDays(histories), ...broken], today));
  const sum = $derived(totals(histories, from));
  const daysPlayed = $derived(calendar.filter((d) => d.played).length);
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
    // This month of the files (UTC), with progress.json.
    const month = dayOf(new Date(now).toISOString()).slice(0, 7);
    const first = await loadParentMonth(month, true);
    if (typeof first === 'string') return failed(first);
    days = first.days;
    progress = first.progress ?? emptyProgress(new Date(now).toISOString());
    histories = [];
    broken = [];
    loadedMonths = [];
    addMonth(month, first.histories, first.broken);
    // The last 30 local days can reach into other months' files: those too,
    // only when a day of them in reach was played (usually the month before).
    const [utcFrom, utcTo] = utcDaysFor(from, today);
    const more = [
      ...new Set(days.filter((d) => d >= utcFrom && d <= utcTo).map((d) => d.slice(0, 7))),
    ]
      .filter((m) => m !== month)
      .sort()
      .reverse();
    for (const other of more) {
      const next = await loadParentMonth(other, false);
      if (typeof next === 'string') return failed(next);
      addMonth(other, next.histories, next.broken);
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
    const result = await loadParentMonth(month, false);
    olderBusy = false;
    if (result === 'locked' || result === 'logged-out') return failed(result);
    if (result === 'offline') {
      olderFailed = true;
      return;
    }
    days = result.days;
    addMonth(month, result.histories, result.broken);
  }

  /** Up to 100 items a request (the API's limit); more, in turn. */
  async function change(keys: string[], action: ParentActionKind): Promise<boolean> {
    notStored = 0;
    for (let i = 0; i < keys.length; i += MAX_CHANGE_ITEMS) {
      const result = await changeItems(keys.slice(i, i + MAX_CHANGE_ITEMS), action);
      if (result === 'locked' || result === 'logged-out') {
        failed(result);
        return false;
      }
      if (result === 'offline') return false;
      // What the API stored, not a guess; "Umí to" that left an item out (a full file).
      if (progress) progress = withStoredItems(progress, result.items);
      if (action === 'known')
        notStored += Object.values(result.items).filter((item) => item === null).length;
    }
    return true;
  }

  /** The parent's acorn changes: the loaded days', and this visit's on top. */
  let acornLines = $state.raw<LedgerEntry[]>([]);
  const allAcornLines = $derived([...acornLines, ...parentLines(histories)]);

  /** One request; the account's wallet (the balance) follows the answer. */
  async function acorns(delta: number, note: string): Promise<boolean> {
    const result = await changeAcorns(delta, note);
    if (result === 'locked' || result === 'logged-out') {
      failed(result);
      return false;
    }
    if (result === 'offline') return false;
    const line: LedgerEntry = {
      at: new Date().toISOString(),
      n: result.n,
      why: 'parent',
      ...(note.trim() ? { note: note.trim() } : {}),
    };
    acornLines = [line, ...acornLines];
    return true;
  }

  /** "7. 12.", the Monday a week starts. */
  const weekLabel = (day: string) => `${Number(day.slice(8))}. ${Number(day.slice(5, 7))}.`;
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

<LandingScene prompt="" framed>
  {#snippet owl()}{/snippet}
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
            {plural(daysPlayed, ['den', 'dny', 'dní'])} s hrou · {plural(sum.games, [
              'hra',
              'hry',
              'her',
            ])} · {durationWords(sum.seconds)}
          </p>
        </section>

        {#if progress}
          <ParentItems {progress} {names} subjects={itemSubjects} {now} onchange={change} />
          {#if notStored > 0}
            <div class="no-print" data-testid="parent-not-stored">
              <Feedback
                kind="info"
                text="Něco se teď nepodařilo uložit ({notStored}). Zkuste to prosím později."
              />
            </div>
          {/if}
        {/if}

        {#if hasEnglish && weeks.length}
          <section class="weeks glass no-print" data-testid="parent-weeks">
            <h3>Vývoj: kolik slovíček umí</h3>
            <ol class="bars">
              {#each weeks as w (w.start)}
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

        <ParentAcorns
          name={profile.name}
          balance={account.walletLoaded ? (account.wallet?.acorns ?? null) : null}
          lines={allAcornLines}
          onchange={acorns}
        />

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
  .parent {
    grid-column: 1 / -1;
    justify-self: center;
    width: 100%;
    max-width: 760px;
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

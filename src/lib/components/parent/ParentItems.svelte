<script lang="ts">
  import { onDestroy } from 'svelte';
  import { destroySignal } from '#lib/lifecycle.js';
  import type { ParentNames } from '#lib/parent-names.js';
  import type { ParentActionKind, ProgressFile } from '#lib/progress/files.js';
  import {
    DIRECTION_LEGEND,
    DIRECTION_TAGS,
    lastSeen,
    shownRows,
    struggleGroups,
    struggles,
    type Struggle,
    type StruggleGroup,
  } from '#lib/progress/parent.js';
  import { reader } from '#lib/speech/reader.svelte.js';
  import { cancelSpeech, speakWord } from '#lib/speech/tts.js';

  /**
   * "Co nejde" in the parent view (A19, F3): every item at "nejde mi" or due
   * again, one dense row each (word and direction tag, right and wrong
   * counts, last seen), grouped by subject: English by unit, math by
   * pattern, the clock by kind; groups worst first. The first rows of each
   * subject are open, the rest behind "Zobrazit všech N"; a group header
   * opens or closes its group. Tapping rows selects them; one action bar
   * then reads them (🔊), marks them known or resets them, after a confirm
   * step, in one request. Printing shows every row, without the controls.
   */
  interface Props {
    progress: Pick<ProgressFile, 'items'>;
    names: ParentNames;
    /** The grade's subjects, in menu order, with their names. */
    subjects: readonly { id: 'english' | 'math' | 'world'; name: string }[];
    now: number;
    /** Saves the change for these items; resolves whether it was saved. */
    onchange: (keys: string[], action: ParentActionKind) => Promise<boolean>;
  }
  let { progress, names, subjects, now, onchange }: Props = $props();

  const destroyed = destroySignal();
  onDestroy(cancelSpeech);
  const r = reader<string>(destroyed);

  const list = $derived(struggles(progress, now));
  const groups = $derived(struggleGroups(progress, list, (id) => names.unit(id)));
  const bySubject = $derived(
    subjects
      .map((subject) => ({ ...subject, groups: groups.filter((g) => g.subject === subject.id) }))
      .filter((s) => s.groups.length > 0),
  );

  /** Groups the parent opened (true) or closed (false); subjects shown whole. */
  let toggled = $state<Record<string, boolean>>({});
  let showAll = $state<Record<string, boolean>>({});
  let selected = $state<string[]>([]);
  let confirming = $state<ParentActionKind | null>(null);
  let saving = $state(false);
  let failed = $state(false);

  const total = (gs: readonly StruggleGroup[]) => gs.reduce((n, g) => n + g.items.length, 0);
  const plural = (n: number, [one, few, many]: readonly [string, string, string]) =>
    `${n} ${n === 1 ? one : n >= 2 && n <= 4 ? few : many}`;

  // A row that is no longer listed (changed, or known since) is no longer selected.
  $effect(() => {
    const listed = new Set(list.map((s) => s.key));
    if (selected.some((k) => !listed.has(k))) selected = selected.filter((k) => listed.has(k));
  });

  function toggleRow(key: string) {
    failed = false;
    confirming = null;
    selected = selected.includes(key) ? selected.filter((k) => k !== key) : [...selected, key];
  }

  function toggleGroup(group: StruggleGroup, shown: number) {
    toggled = { ...toggled, [group.id]: shown < group.items.length };
  }

  function clear() {
    selected = [];
    confirming = null;
    failed = false;
    r.stop();
  }

  async function confirm() {
    if (!confirming || saving || selected.length === 0) return;
    saving = true;
    failed = false;
    r.stop();
    const ok = await onchange([...selected], confirming);
    saving = false;
    if (ok) clear();
    else failed = true;
  }

  /** The selected English words, in the order shown. */
  const words = $derived(
    list.filter((s) => s.item.kind === 'en' && selected.includes(s.key)).map((s) => s.key),
  );

  async function hear() {
    for (const key of words) {
      const item = list.find((s) => s.key === key)?.item;
      const word = item?.kind === 'en' ? names.word(item.wordId) : undefined;
      if (!word) continue;
      const done = await r.read(key, [(signal) => speakWord(word, 'en', signal)], {
        restart: true,
      });
      if (!done) return;
    }
  }

  const question = (action: ParentActionKind, n: number) =>
    action === 'known'
      ? n === 1
        ? 'Označit, že to umí?'
        : `Označit ${plural(n, ['položku', 'položky', 'položek'])}, že je umí?`
      : n === 1
        ? 'Začít s tím znovu od nuly?'
        : `Vynulovat ${plural(n, ['položku', 'položky', 'položek'])} a začít znovu?`;

  /** The row's main text: an English word without its direction, a fact, a clock task. */
  function label(s: Struggle): string {
    if (s.item.kind === 'clock') return names.detail(s.key);
    return names.item(s.key);
  }
</script>

{#snippet row(s: Struggle, folded: boolean)}
  {@const on = selected.includes(s.key)}
  <li class="item" class:folded data-testid="parent-item" data-item={s.key}>
    <button
      class="row"
      class:is-chosen={on}
      class:speaking={r.isReading(s.key)}
      aria-pressed={on}
      onclick={() => toggleRow(s.key)}
    >
      <span class="check no-print" aria-hidden="true">{on ? '✓' : ''}</span>
      <span class="main">
        <span class="name">{label(s)}</span>
        {#if s.item.kind === 'en'}
          <span class="tag" data-testid="parent-item-direction">
            {DIRECTION_TAGS[s.item.direction]}
          </span>
        {/if}
      </span>
      <span class="meta">
        <span class="counts" data-testid="parent-item-counts">✓{s.r} ✗{s.w}</span>
        <span class="seen">{lastSeen(s.t, new Date(now))}</span>
        {#if s.kind === 'due'}
          <span class="due" data-testid="parent-item-due">zopakovat</span>
        {/if}
      </span>
    </button>
  </li>
{/snippet}

<section class="struggles print-area" data-testid="parent-struggles">
  <header class="intro glass">
    <h3>Co nejde</h3>
    {#if list.length === 0}
      <p class="empty" data-testid="parent-struggles-empty">Teď tu nic není: všechno jde. 🎉</p>
    {:else}
      <p class="hint no-print">
        Ťukněte na řádky a vyberte, co chcete přehrát, označit, že to umí, nebo vynulovat.
      </p>
      <p class="hint print-only">
        ✓ správně · ✗ špatně · zopakovat: uměl/a to, ale dlouho se neopakovalo
      </p>
    {/if}
  </header>

  {#each bySubject as subject (subject.id)}
    {@const shown = shownRows(subject.groups, toggled, showAll[subject.id] ?? false)}
    {@const hidden = total(subject.groups) - Object.values(shown).reduce((a, b) => a + b, 0)}
    <section class="subject glass" data-testid="parent-subject-{subject.id}">
      <h4>{subject.name} · {total(subject.groups)}</h4>
      {#if subject.id === 'english'}
        <p class="legend" data-testid="parent-legend">{DIRECTION_LEGEND}</p>
      {/if}
      {#each subject.groups as group (group.id)}
        {@const open = shown[group.id] ?? 0}
        <div class="group" data-testid="parent-group" data-group={group.id}>
          <button
            class="group-head"
            aria-expanded={open > 0}
            onclick={() => toggleGroup(group, open)}
            data-testid="parent-group-head"
          >
            <span class="chev no-print" aria-hidden="true">▸</span>
            <span class="title">{group.title} · {group.items.length}</span>
            {#if group.answers}
              <span class="answers" data-testid="parent-pattern-answers">
                {plural(group.answers.wrong, ['chyba', 'chyby', 'chyb'])} z
                {group.answers.right + group.answers.wrong}
                {group.answers.right + group.answers.wrong === 1 ? 'pokusu' : 'pokusů'}
              </span>
            {/if}
          </button>
          <ul>
            {#each group.items as s, i (s.key)}{@render row(s, i >= open)}{/each}
          </ul>
        </div>
      {/each}
      {#if hidden > 0}
        <button
          class="btn btn-secondary btn-sm more no-print"
          onclick={() => {
            showAll = { ...showAll, [subject.id]: true };
            const opened = { ...toggled };
            for (const g of subject.groups) delete opened[g.id];
            toggled = opened;
          }}
          data-testid="parent-show-all"
        >
          Zobrazit všech {total(subject.groups)}
        </button>
      {/if}
    </section>
  {/each}

  {#if selected.length > 0}
    <div class="bar no-print" role="region" aria-label="Vybrané řádky" data-testid="parent-bar">
      {#if confirming}
        <span class="ask" data-testid="parent-confirm">
          {question(confirming, selected.length)}
        </span>
        <span class="buttons">
          <button
            class="btn btn-primary btn-sm"
            onclick={confirm}
            disabled={saving}
            data-testid="parent-confirm-yes"
          >
            {confirming === 'known' ? 'Ano, umí to' : 'Ano, vynulovat'}
          </button>
          <button
            class="btn btn-quiet btn-sm"
            onclick={() => (confirming = null)}
            disabled={saving}
            data-testid="parent-confirm-no"
          >
            Zpět
          </button>
        </span>
      {:else}
        <span class="count" data-testid="parent-selected">Vybráno: {selected.length}</span>
        <span class="buttons">
          {#if words.length > 0}
            <button
              class="btn btn-secondary btn-sm hear"
              aria-label="Přehrát vybraná slovíčka"
              onclick={hear}
              data-testid="parent-hear"
            >
              🔊
            </button>
          {/if}
          <button
            class="btn btn-secondary btn-sm"
            onclick={() => (confirming = 'known')}
            data-testid="parent-known"
          >
            Umí to
          </button>
          <button
            class="btn btn-secondary btn-sm"
            onclick={() => (confirming = 'reset')}
            data-testid="parent-reset"
          >
            Vynulovat
          </button>
          <button
            class="btn btn-quiet btn-sm"
            aria-label="Zrušit výběr"
            onclick={clear}
            data-testid="parent-clear"
          >
            ✕
          </button>
        </span>
      {/if}
      {#if failed}
        <p class="failed" data-testid="parent-item-failed">
          Teď se to nepodařilo uložit. Zkuste to znovu.
        </p>
      {/if}
    </div>
  {/if}
</section>

<style>
  .struggles {
    display: flex;
    flex-direction: column;
    gap: 10px;
    color: var(--text);
  }

  .intro,
  .subject {
    border-radius: var(--radius-lg);
    padding: 12px 14px;
  }

  h3 {
    font-family: var(--font-display);
    font-size: var(--fs-lg);
    line-height: 1.2;
  }
  h4 {
    font-family: var(--font-display);
    font-size: var(--fs-md);
    line-height: 1.2;
  }
  .hint,
  .legend {
    margin-top: 4px;
    font-size: var(--fs-sm);
    font-weight: 600;
    color: var(--text-light);
  }
  .empty {
    margin-top: 6px;
    font-weight: 700;
  }

  .group {
    margin-top: 8px;
  }
  .group-head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0 10px;
    width: 100%;
    min-height: 44px;
    padding: 4px 6px;
    border: 0;
    border-radius: var(--radius-md);
    background: transparent;
    color: var(--text);
    font: inherit;
    font-weight: 800;
    text-align: left;
    cursor: pointer;
  }
  .chev {
    display: inline-block;
    width: 1em;
    transition: transform 0.15s;
  }
  .group-head[aria-expanded='true'] .chev {
    transform: rotate(90deg);
  }
  .title {
    flex: 1 1 auto;
    min-width: 0;
  }
  .answers {
    font-size: var(--fs-sm);
    font-weight: 700;
    color: var(--text-light);
  }

  ul {
    list-style: none;
    display: grid;
    gap: 2px;
  }
  .item.folded {
    display: none;
  }

  .row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0 12px;
    width: 100%;
    min-height: 44px;
    padding: 4px 8px;
    border: 2px solid transparent;
    border-radius: var(--radius-md);
    background: var(--card-solid);
    color: var(--text);
    font: inherit;
    text-align: left;
    cursor: pointer;
  }
  .check {
    flex: none;
    display: grid;
    place-items: center;
    width: 22px;
    height: 22px;
    border: 2px solid var(--border-strong);
    border-radius: var(--radius-sm);
    font-size: var(--fs-sm);
    font-weight: 800;
  }
  .is-chosen .check {
    border-color: transparent;
    background: var(--text);
    color: var(--card-solid);
  }
  .main {
    flex: 1 1 14rem;
    min-width: 0;
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0 8px;
  }
  .name {
    font-weight: 800;
    overflow-wrap: anywhere;
  }
  .tag {
    font-size: var(--fs-sm);
    font-weight: 800;
    color: var(--text-light);
    white-space: nowrap;
  }
  .meta {
    flex: 0 0 auto;
    display: flex;
    align-items: baseline;
    gap: 10px;
    margin-left: auto;
    font-size: var(--fs-sm);
    font-weight: 700;
    color: var(--text-light);
    white-space: nowrap;
  }
  .counts {
    font-variant-numeric: tabular-nums;
    color: var(--text);
  }
  .due {
    padding: 0 6px;
    border-radius: var(--radius-pill);
    background: var(--sunken);
    color: var(--text);
  }

  .more {
    margin-top: 8px;
  }

  .bar {
    position: sticky;
    bottom: 8px;
    z-index: 2;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 6px 10px;
    padding: 8px 10px;
    border: 2px solid var(--border-strong);
    border-radius: var(--radius-lg);
    background: var(--card-solid);
    box-shadow: var(--shadow-lg);
  }
  .count,
  .ask {
    font-weight: 800;
  }
  .buttons {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .hear {
    min-width: 44px;
    padding: 0 10px;
  }
  .failed {
    width: 100%;
    font-size: var(--fs-sm);
    font-weight: 700;
    color: var(--text-light);
  }

  .print-only {
    display: none;
  }

  @media print {
    .print-only {
      display: block;
    }
    .item.folded {
      display: block;
    }
    .intro,
    .subject {
      padding: 0;
    }
    .group {
      break-inside: avoid-page;
    }
    .group-head {
      min-height: 0;
      padding: 4px 0 0;
    }
    .row {
      min-height: 0;
      padding: 1px 0;
      border: 0;
      border-bottom: 1px solid var(--border);
      border-radius: 0;
    }
  }
</style>

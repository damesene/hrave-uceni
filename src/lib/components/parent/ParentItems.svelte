<script lang="ts">
  import { onDestroy } from 'svelte';
  import { destroySignal } from '#lib/lifecycle.js';
  import type { ParentNames } from '#lib/parent-names.js';
  import type { ParentActionKind, ProgressFile } from '#lib/progress/files.js';
  import {
    MATH_PATTERN_NAMES,
    lastSeen,
    mathGroups,
    struggles,
    type Struggle,
  } from '#lib/progress/parent.js';
  import { reader } from '#lib/speech/reader.svelte.js';
  import { cancelSpeech, speakWord } from '#lib/speech/tts.js';

  /**
   * "Co nejde" in the parent view (A19, F3): the items at "nejde mi" and those
   * due again, by subject; English words with their direction, 🔊 to hear
   * them; math facts by pattern ("Odčítání přes desítku: 6 chyb z 9
   * pokusů"); clock tasks in words. Each item can be marked known or reset,
   * after a confirm step. This list is what "Vytisknout" prints.
   */
  interface Props {
    progress: Pick<ProgressFile, 'items'>;
    names: ParentNames;
    /** The grade's subjects, in menu order, with their names. */
    subjects: readonly { id: 'english' | 'math' | 'world'; name: string }[];
    now: number;
    /** Saves the change; resolves whether it was saved. */
    onchange: (key: string, action: ParentActionKind) => Promise<boolean>;
  }
  let { progress, names, subjects, now, onchange }: Props = $props();

  const destroyed = destroySignal();
  onDestroy(cancelSpeech);
  const r = reader<string>(destroyed);

  const list = $derived(struggles(progress, now));
  const english = $derived(list.filter((s) => s.item.kind === 'en'));
  const groups = $derived(mathGroups(progress, list));
  const clock = $derived(list.filter((s) => s.item.kind === 'clock'));
  const count = (id: string) =>
    id === 'english' ? english.length : id === 'math' ? groups.length : clock.length;

  let confirming = $state<{ key: string; action: ParentActionKind } | null>(null);
  let saving = $state(false);
  let failed = $state<string | null>(null);

  const plural = (n: number, [one, few, many]: readonly [string, string, string]) =>
    `${n} ${n === 1 ? one : n >= 2 && n <= 4 ? few : many}`;

  async function confirm() {
    if (!confirming || saving) return;
    const { key, action } = confirming;
    saving = true;
    failed = null;
    const ok = await onchange(key, action);
    saving = false;
    if (ok) confirming = null;
    else failed = key;
  }

  function hear(s: Struggle) {
    if (s.item.kind !== 'en') return;
    const word = names.word(s.item.wordId);
    if (word) void r.read(s.key, [(signal) => speakWord(word, 'en', signal)]);
  }
</script>

{#snippet row(s: Struggle)}
  {@const word = s.item.kind === 'en' ? names.word(s.item.wordId) : undefined}
  <li class="item" class:speaking={r.isReading(s.key)} data-testid="parent-item" data-item={s.key}>
    <div class="what">
      <span class="name">{names.item(s.key)}</span>
      {#if names.detail(s.key)}<span class="detail">{names.detail(s.key)}</span>{/if}
      <span class="facts">
        <span class="chip {s.kind}" data-testid="parent-item-kind">
          {s.kind === 'due' ? 'připomenout' : 'nejde'}
        </span>
        <span>✓ {s.r} · ✗ {s.w}</span>
        <span>{lastSeen(s.t, new Date(now))}</span>
      </span>
    </div>
    <div class="actions no-print">
      {#if word}
        <button
          class="btn btn-secondary btn-sm hear"
          aria-label="Přehrát {word.en}"
          onclick={() => hear(s)}
          data-testid="parent-hear"
        >
          🔊
        </button>
      {/if}
      {#if confirming?.key === s.key}
        <span class="ask" data-testid="parent-confirm">
          {confirming.action === 'known' ? 'Označit, že to umí?' : 'Začít s tím znovu od nuly?'}
        </span>
        <button
          class="btn btn-primary btn-sm"
          onclick={confirm}
          disabled={saving}
          data-testid="parent-confirm-yes"
        >
          {confirming.action === 'known' ? 'Ano, umí to' : 'Ano, vynulovat'}
        </button>
        <button
          class="btn btn-quiet btn-sm"
          onclick={() => (confirming = null)}
          disabled={saving}
          data-testid="parent-confirm-no"
        >
          Zpět
        </button>
      {:else}
        <button
          class="btn btn-secondary btn-sm"
          onclick={() => (confirming = { key: s.key, action: 'known' })}
          data-testid="parent-known"
        >
          Umí to
        </button>
        <button
          class="btn btn-quiet btn-sm"
          onclick={() => (confirming = { key: s.key, action: 'reset' })}
          data-testid="parent-reset"
        >
          Vynulovat
        </button>
      {/if}
    </div>
    {#if failed === s.key}
      <p class="failed no-print" data-testid="parent-item-failed">
        Teď se to nepodařilo uložit. Zkuste to znovu.
      </p>
    {/if}
  </li>
{/snippet}

<section class="struggles glass print-area" data-testid="parent-struggles">
  <h3>Co nejde</h3>
  {#if list.length === 0}
    <p class="empty" data-testid="parent-struggles-empty">Teď tu nic není: všechno jde. 🎉</p>
  {/if}
  {#each subjects.filter((s) => count(s.id) > 0) as subject (subject.id)}
    <div class="subject" data-testid="parent-subject-{subject.id}">
      <h4>{subject.name}</h4>
      {#if subject.id === 'english'}
        <ul>
          {#each english as s (s.key)}{@render row(s)}{/each}
        </ul>
      {:else if subject.id === 'math'}
        {#each groups as group (group.pattern)}
          <h5 data-testid="parent-pattern" data-pattern={group.pattern}>
            {MATH_PATTERN_NAMES[group.pattern]}:
            {plural(group.wrong, ['chyba', 'chyby', 'chyb'])} z
            {group.right + group.wrong}
            {group.right + group.wrong === 1 ? 'pokusu' : 'pokusů'}
          </h5>
          <ul>
            {#each group.items as s (s.key)}{@render row(s)}{/each}
          </ul>
        {/each}
      {:else}
        <ul>
          {#each clock as s (s.key)}{@render row(s)}{/each}
        </ul>
      {/if}
    </div>
  {/each}
</section>

<style>
  .struggles {
    border-radius: var(--radius-lg);
    padding: 12px 14px;
    color: var(--text);
  }

  h3 {
    font-family: var(--font-display);
    font-size: var(--fs-lg);
    line-height: 1.2;
  }
  h4 {
    font-family: var(--font-display);
    font-size: var(--fs-md);
    margin-top: 10px;
  }
  h5 {
    font-size: var(--fs-sm);
    font-weight: 800;
    margin-top: 8px;
    color: var(--text-light);
  }

  .empty {
    margin-top: 6px;
    font-weight: 700;
  }

  ul {
    list-style: none;
    display: grid;
    gap: 6px;
    margin-top: 6px;
  }

  .item {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px 10px;
    padding: 8px 10px;
    border: 2px solid var(--border);
    border-radius: var(--radius-md);
    background: var(--card-solid);
  }

  .what {
    flex: 1 1 200px;
    min-width: 0;
    display: grid;
    gap: 2px;
  }
  .name {
    font-weight: 800;
    overflow-wrap: anywhere;
  }
  .detail,
  .facts {
    font-size: var(--fs-sm);
    font-weight: 600;
    color: var(--text-light);
  }
  .facts {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 2px 10px;
  }

  .chip {
    padding: 0 8px;
    border-radius: var(--radius-pill);
    font-weight: 800;
    color: var(--text);
    background: var(--sunken);
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: flex-end;
    gap: 6px;
  }
  .hear {
    min-width: 44px;
    padding: 0 10px;
  }
  .ask {
    font-size: var(--fs-sm);
    font-weight: 800;
  }

  .failed {
    width: 100%;
    font-size: var(--fs-sm);
    font-weight: 700;
    color: var(--text-light);
  }
</style>

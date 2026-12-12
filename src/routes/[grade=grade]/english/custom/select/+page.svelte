<script lang="ts">
  import { SvelteSet } from 'svelte/reactivity';
  import type { Word } from '#lib/content/types.js';
  import { CUSTOM_WORD_SET, routes } from '#lib/routes.js';
  import type { PageProps } from './$types';
  import { gradeSelection, selectedWords } from '#lib/state/selection.js';
  import { goto } from '$app/navigation';

  let { data }: PageProps = $props();
  const categories = $derived(data.categories);

  // --- Picker state ---

  /** Selected word ids. A word in several categories is one id, so it is picked once. */
  // svelte-ignore state_referenced_locally
  const selection = gradeSelection(data.grade);
  const selected = new SvelteSet<string>(selection.value);

  function toggleWord(w: Word) {
    if (selected.has(w.id)) selected.delete(w.id);
    else selected.add(w.id);
  }

  function toggleCategory(catId: string) {
    const cat = categories.find((c) => c.id === catId);
    if (!cat) return;
    const allSel = cat.words.every((w) => selected.has(w.id));
    for (const w of cat.words) {
      if (allSel) selected.delete(w.id);
      else selected.add(w.id);
    }
  }

  function isCatSelected(catId: string): boolean {
    const cat = categories.find((c) => c.id === catId);
    if (!cat) return false;
    return cat.words.every((w) => selected.has(w.id));
  }

  function isCatPartial(catId: string): boolean {
    const cat = categories.find((c) => c.id === catId);
    if (!cat) return false;
    const count = cat.words.filter((w) => selected.has(w.id)).length;
    return count > 0 && count < cat.words.length;
  }

  const allIds = $derived([...new Set(categories.flatMap((c) => c.words.map((w) => w.id)))]);
  const everySelected = $derived(allIds.length > 0 && allIds.every((id) => selected.has(id)));
  const someSelected = $derived(!everySelected && allIds.some((id) => selected.has(id)));

  function toggleAll() {
    const select = !everySelected;
    selected.clear();
    if (select) for (const id of allIds) selected.add(id);
  }

  /** Words to play: known ids only, in category order. */
  const chosen = $derived(selectedWords(allIds, categories).filter((w) => selected.has(w.id)));

  function confirm() {
    selection.value = chosen.map((w) => w.id);
    goto(routes.english.wordSet(data.grade, CUSTOM_WORD_SET));
  }

  const expanded = new SvelteSet<string>();

  function toggleExpand(catId: string) {
    if (expanded.has(catId)) expanded.delete(catId);
    else expanded.add(catId);
  }
</script>

<div class="picker">
  <div class="picker-title">Vyber si slovíčka:</div>

  <div class="cat-section select-all">
    <label class="cat-header" data-testid="picker-all">
      <span class="check-hit">
        <input
          class="cat-check"
          type="checkbox"
          checked={everySelected}
          indeterminate={someSelected}
          onchange={toggleAll}
        />
      </span>
      <span class="cat-name">Vybrat vše</span>
    </label>
  </div>

  {#each categories as cat (cat.id)}
    <div class="cat-section">
      <!-- The checkbox picks the whole category; the rest of the row opens its words. -->
      <div class="cat-header" data-testid="picker-category" data-category={cat.id}>
        <label class="check-hit" aria-label="Vybrat {cat.name}">
          <input
            class="cat-check"
            type="checkbox"
            checked={isCatSelected(cat.id)}
            indeterminate={isCatPartial(cat.id)}
            data-testid="picker-category-check"
            onchange={() => toggleCategory(cat.id)}
          />
        </label>
        <button
          class="cat-expand"
          aria-expanded={expanded.has(cat.id)}
          onclick={() => toggleExpand(cat.id)}
        >
          <span class="cat-icon">{cat.icon}</span>
          <span class="cat-name">{cat.name}</span>
          <span class="expand-arrow" class:open={expanded.has(cat.id)}>▶</span>
        </button>
      </div>

      {#if expanded.has(cat.id)}
        <div class="words-list">
          {#each cat.words as w (w.id)}
            <label class="word-item" class:checked={selected.has(w.id)}>
              <input
                type="checkbox"
                checked={selected.has(w.id)}
                data-testid="picker-word"
                data-word={w.id}
                onchange={() => toggleWord(w)}
              />
              <span class="word-emoji">{w.emoji}</span>
              <span class="word-text">{w.cz} · {w.en}</span>
            </label>
          {/each}
        </div>
      {/if}
    </div>
  {/each}
</div>

{#if chosen.length > 0}
  <button class="btn btn-primary btn-lg confirm-btn" data-testid="picker-confirm" onclick={confirm}>
    ▶ Hrát ({chosen.length}
    {chosen.length === 1 ? 'slovíčko' : chosen.length < 5 ? 'slovíčka' : 'slovíček'})
  </button>
{/if}

<style>
  .picker {
    width: 100%;
  }

  .picker-title {
    font-family: var(--font-display);
    font-size: 1.2rem;
    color: var(--text);
    text-align: center;
    margin-bottom: 16px;
  }

  /* Glass rows, as every card of the app. */
  .cat-section {
    margin-bottom: 8px;
    background: var(--glass-fill);
    backdrop-filter: var(--glass-blur);
    border: 1px solid var(--glass-border);
    border-radius: var(--radius-md);
    overflow: hidden;
    box-shadow: var(--glass-shadow);
  }

  .cat-header {
    display: flex;
    align-items: center;
    width: 100%;
    min-height: 56px;
    font-family: var(--font-display);
    font-size: 1.05rem;
    color: var(--text);
  }

  label.cat-header {
    cursor: pointer;
  }

  label.cat-header:hover,
  .cat-expand:hover {
    background: var(--hover-bg);
  }

  /* A 48px target around the checkbox. */
  .check-hit {
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    width: 52px;
    align-self: stretch;
    cursor: pointer;
  }

  .cat-expand {
    flex: 1;
    display: flex;
    align-items: center;
    gap: 10px;
    align-self: stretch;
    padding: 0 16px 0 4px;
    border: none;
    background: none;
    font: inherit;
    color: inherit;
    text-align: left;
    cursor: pointer;
  }

  /*
   * Drawn checkboxes, 28px, in the subject accent: an empty box in the border
   * colour, a filled one with a white tick, a dash when part of a category is picked.
   */
  .cat-check,
  .word-item input {
    appearance: none;
    display: grid;
    place-content: center;
    width: 28px;
    height: 28px;
    flex-shrink: 0;
    margin: 0;
    border: 2.5px solid var(--border-strong);
    border-radius: 8px;
    background: var(--card-solid);
    cursor: pointer;
    transition:
      background 0.15s,
      border-color 0.15s;
  }
  .cat-check::before,
  .word-item input::before {
    content: '';
    width: 14px;
    height: 10px;
    border: solid var(--on-accent);
    border-width: 0 0 3.5px 3.5px;
    transform: translateY(-2px) rotate(-45deg) scale(0);
  }
  .cat-check:checked,
  .word-item input:checked,
  .cat-check:indeterminate {
    background: var(--subject-accent);
    border-color: var(--subject-accent);
  }
  .cat-check:checked::before,
  .word-item input:checked::before {
    transform: translateY(-2px) rotate(-45deg) scale(1);
  }
  .cat-check:indeterminate::before {
    width: 12px;
    height: 0;
    border-width: 0 0 3.5px;
    transform: none;
  }
  /* Dark themes: the accent is the ink, a lighter fill with a dark tick. */
  :global(body:is(.evening, .night)) .cat-check:is(:checked, :indeterminate),
  :global(body:is(.evening, .night)) .word-item input:checked {
    background: var(--subject-ink);
    border-color: var(--subject-ink);
  }
  :global(body:is(.evening, .night)) .cat-check::before,
  :global(body:is(.evening, .night)) .word-item input::before {
    border-color: var(--bg);
  }
  .cat-icon {
    font-size: 1.3rem;
  }
  .cat-name {
    flex: 1;
    font-weight: 600;
    /* A long unit name wraps into a tight block, not widely spaced lines. */
    line-height: 1.2;
  }

  .expand-arrow {
    font-size: 0.75rem;
    color: var(--text-light);
    transition: transform 0.2s;
  }
  .expand-arrow.open {
    transform: rotate(90deg);
  }

  .words-list {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 4px;
    padding: 0 12px 12px;
  }

  .word-item {
    display: flex;
    align-items: center;
    gap: 10px;
    min-height: 48px;
    padding: 6px 10px;
    border-radius: var(--radius-sm);
    cursor: pointer;
    font-size: 0.9rem;
    transition: background 0.15s;
  }

  .word-item:hover {
    background: var(--hover-bg);
  }
  .word-item.checked {
    background: var(--subject-tint);
  }

  .word-emoji {
    font-size: 1.1rem;
  }
  .word-text {
    font-family: var(--font-body);
    color: var(--text);
  }

  /* Stays in reach at the bottom while the list scrolls. */
  .confirm-btn {
    position: sticky;
    bottom: 16px;
    width: 100%;
    max-width: 360px;
    margin: 20px auto 0;
  }

  @media (max-width: 500px) {
    .words-list {
      grid-template-columns: 1fr;
    }
  }
</style>

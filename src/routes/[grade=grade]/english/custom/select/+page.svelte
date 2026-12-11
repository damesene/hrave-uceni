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
    <button class="cat-header" data-testid="picker-all" onclick={toggleAll}>
      <input
        class="cat-check"
        type="checkbox"
        checked={everySelected}
        indeterminate={someSelected}
        onclick={(e) => e.stopPropagation()}
        onchange={toggleAll}
      />
      <span class="cat-name">Vybrat vše</span>
    </button>
  </div>

  {#each categories as cat (cat.id)}
    <div class="cat-section">
      <button
        class="cat-header"
        data-testid="picker-category"
        data-category={cat.id}
        onclick={() => toggleExpand(cat.id)}
      >
        <input
          class="cat-check"
          type="checkbox"
          checked={isCatSelected(cat.id)}
          indeterminate={isCatPartial(cat.id)}
          onclick={(e) => e.stopPropagation()}
          data-testid="picker-category-check"
          onchange={() => toggleCategory(cat.id)}
        />
        <span class="cat-icon">{cat.icon}</span>
        <span class="cat-name">{cat.name}</span>
        <span class="expand-arrow" class:open={expanded.has(cat.id)}>▶</span>
      </button>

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
              <span class="word-text">{w.cz} — {w.en}</span>
            </label>
          {/each}
        </div>
      {/if}
    </div>
  {/each}
</div>

{#if chosen.length > 0}
  <button class="confirm-btn" data-testid="picker-confirm" onclick={confirm}>
    ▶ Hrát ({chosen.length}
    {chosen.length === 1 ? 'slovíčko' : chosen.length < 5 ? 'slovíčka' : 'slovíček'})
  </button>
{/if}

<style>
  .picker {
    width: 100%;
  }

  .picker-title {
    font-family: 'Baloo 2', sans-serif;
    font-size: 1.2rem;
    color: var(--text);
    text-align: center;
    margin-bottom: 16px;
  }

  .cat-section {
    margin-bottom: 8px;
    background: var(--card);
    border-radius: 14px;
    overflow: hidden;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.05);
  }

  .cat-header {
    display: flex;
    align-items: center;
    gap: 10px;
    width: 100%;
    padding: 14px 16px;
    border: none;
    background: none;
    cursor: pointer;
    font-family: 'Baloo 2', sans-serif;
    font-size: 1.05rem;
    color: var(--text);
    text-align: left;
  }

  .cat-header:hover {
    background: rgba(128, 128, 128, 0.1);
  }

  .cat-check {
    width: 20px;
    height: 20px;
    cursor: pointer;
    accent-color: var(--purple);
  }
  .cat-icon {
    font-size: 1.3rem;
  }
  .cat-name {
    flex: 1;
    font-weight: 600;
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
    gap: 8px;
    padding: 8px 10px;
    border-radius: 10px;
    cursor: pointer;
    font-size: 0.9rem;
    transition: background 0.15s;
  }

  .word-item:hover {
    background: rgba(128, 128, 128, 0.12);
  }
  .word-item.checked {
    background: rgba(167, 139, 250, 0.1);
  }

  .word-item input {
    width: 16px;
    height: 16px;
    cursor: pointer;
    accent-color: var(--purple);
  }
  .word-emoji {
    font-size: 1.1rem;
  }
  .word-text {
    font-family: 'Nunito', sans-serif;
    color: var(--text);
  }

  .confirm-btn {
    position: sticky;
    bottom: 16px;
    display: block;
    width: 100%;
    max-width: 360px;
    margin: 20px auto 0;
    padding: 16px;
    border: none;
    border-radius: 50px;
    font-family: 'Baloo 2', sans-serif;
    font-size: 1.2rem;
    font-weight: 700;
    color: white;
    cursor: pointer;
    background: linear-gradient(135deg, var(--purple), #8b5cf6);
    box-shadow: 0 6px 24px rgba(167, 139, 250, 0.4);
    transition: all 0.2s;
  }

  .confirm-btn:hover {
    transform: translateY(-2px);
    box-shadow: 0 8px 32px rgba(167, 139, 250, 0.5);
  }
  .confirm-btn:active {
    transform: scale(0.97);
  }

  @media (max-width: 500px) {
    .words-list {
      grid-template-columns: 1fr;
    }
  }
</style>

<script lang="ts">
  import type { Snippet } from 'svelte';
  import { onMount } from 'svelte';
  import { page } from '$app/state';
  import { goto } from '$app/navigation';
  import { loadCategories } from '#lib/data/words.js';
  import { categories, findCategory } from '#lib/stores/game.js';
  import { timerSeconds, timerIcon, timerVisible } from '#lib/stores/timer.js';

  const timerDisplay = $derived(() => {
    const s = $timerSeconds;
    const m = Math.min(Math.floor(s / 60), 99);
    const sec = s % 60;
    return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  });

  let { children }: { children: Snippet } = $props();

  onMount(async () => {
    categories.set(await loadCategories());
  });

  const pathSegments = $derived(page.url.pathname.replace(/\/$/, '').split('/').filter(Boolean));
  const isRoot = $derived(pathSegments.length <= 1);

  const categoryId = $derived(page.params.categoryId);
  const isCustom = $derived(pathSegments[1] === 'custom');
  const category = $derived(
    isCustom
      ? { icon: '✨', name: 'Vlastní výběr' }
      : categoryId
        ? findCategory(categoryId, $categories)
        : undefined,
  );

  function goBack() {
    if (isRoot) {
      goto('/');
    } else {
      // Go up one level
      const parent = '/' + pathSegments.slice(0, -1).join('/');
      goto(parent);
    }
  }

  const backLabel = $derived(isRoot ? '🏠 Domů' : '⬅ Zpět');
</script>

<svelte:head>
  <title>Angličtina hravě — Slovíčka pro děti</title>
</svelte:head>

<div class="app">
  <header class="sticky-header">
    <button class="btn-back" data-testid="header-back" onclick={goBack}>{backLabel}</button>
    <div class="header-center">
      <h1 data-testid="header-title">🌎 Angličtina <span>hravě</span></h1>
      <div class="header-category" data-testid="header-subtitle" class:visible={!!category}>
        {#if category}{category.icon} {category.name}{/if}
      </div>
    </div>
    {#if $timerVisible}
      <div class="timer" data-testid="header-timer">
        {#if $timerIcon}<span class="timer-icon">{$timerIcon}</span>{/if}
        <span class="timer-display">⏱ {timerDisplay()}</span>
      </div>
    {/if}
  </header>

  <div class="content">
    {@render children()}
  </div>
</div>

<style>
  .app {
    position: relative;
    z-index: 1;
    max-width: 700px;
    margin: 0 auto;
    min-height: 100vh;
    display: flex;
    flex-direction: column;
    align-items: center;
  }

  .sticky-header {
    position: sticky;
    top: 0;
    z-index: 100;
    width: 100vw;
    max-width: 100vw;
    height: 56px;
    background: var(--header-bg, rgba(255, 248, 231, 0.92));
    backdrop-filter: blur(12px);
    -webkit-backdrop-filter: blur(12px);
    border-bottom: 2px solid var(--border);
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .header-center {
    text-align: center;
  }

  .header-center h1 {
    font-family: 'Baloo 2', sans-serif;
    font-size: 1.3rem;
    color: var(--text);
    line-height: 1.2;
  }

  .header-center h1 span {
    color: var(--primary);
  }

  .header-category {
    font-family: 'Baloo 2', sans-serif;
    font-size: 0.85rem;
    font-weight: 600;
    color: var(--text-light);
    line-height: 1.2;
    visibility: hidden;
  }

  .header-category.visible {
    visibility: visible;
  }

  .btn-back {
    position: absolute;
    left: 16px;
    padding: 8px 16px;
    border: none;
    border-radius: 50px;
    font-family: 'Baloo 2', sans-serif;
    font-size: 0.85rem;
    font-weight: 600;
    color: white;
    cursor: pointer;
    transition: all 0.2s;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
    background: linear-gradient(135deg, #94a3b8, #64748b);
    white-space: nowrap;
  }

  .btn-back:hover {
    transform: translateY(-2px);
    box-shadow: 0 4px 16px rgba(0, 0, 0, 0.15);
  }
  .btn-back:active {
    transform: scale(0.96);
  }

  .timer {
    position: absolute;
    right: 60px;
    display: flex;
    align-items: center;
    gap: 4px;
    font-family: 'Baloo 2', sans-serif;
    font-size: 0.85rem;
    font-weight: 600;
    color: var(--text-light);
    white-space: nowrap;
  }

  .timer-icon {
    font-size: 1.1rem;
  }
  .timer-display {
    font-variant-numeric: tabular-nums;
  }

  .content {
    width: 100%;
    padding: 20px;
  }

  @media (max-width: 500px) {
    .header-center h1 {
      font-size: 1.1rem;
    }
    .btn-back {
      padding: 6px 12px;
      font-size: 0.8rem;
      left: 10px;
    }
    .timer {
      font-size: 0.75rem;
      right: 52px;
    }
  }
</style>

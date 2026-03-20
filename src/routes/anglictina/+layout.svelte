<script lang="ts">
  import type { Snippet } from 'svelte';
  import { onMount } from 'svelte';
  import { loadCategories } from '$lib/data/words';
  import { categories } from '$lib/stores/game';

  let { children }: { children: Snippet } = $props();

  onMount(async () => {
    categories.set(await loadCategories());
  });
</script>

<svelte:head>
  <title>Angličtina hravě — Slovíčka pro děti</title>
</svelte:head>

<div class="app">
  <div class="header">
    <h1>🧒 Angličtina <span>hravě</span></h1>
    <p class="subtitle">Nauč se anglická slovíčka!</p>
  </div>

  {@render children()}
</div>

<style>
  .app {
    position: relative;
    z-index: 1;
    max-width: 700px;
    margin: 0 auto;
    padding: 20px;
    min-height: 100vh;
    display: flex;
    flex-direction: column;
    align-items: center;
  }

  .header {
    text-align: center;
    padding: 20px 0 10px;
  }

  .header h1 {
    font-family: 'Baloo 2', sans-serif;
    font-size: 2rem;
    color: var(--text);
    line-height: 1.2;
  }

  .header h1 span { color: var(--primary); }

  .subtitle {
    font-size: 1rem;
    color: var(--text-light);
    margin-top: 4px;
  }

  @media (max-width: 500px) {
    .header h1 { font-size: 1.5rem; }
  }
</style>

<script lang="ts">
  import type { Category } from '$lib/data/words';
  import { goto } from '$app/navigation';
  import { appUrl } from '$lib/stores/game';

  interface Props {
    categories: Category[];
  }

  let { categories }: Props = $props();


</script>

<div class="cat-grid">
  <button class="cat-card custom" onclick={() => goto(appUrl('custom'))}>
    <div class="cat-card-icon">✨</div>
    <div class="cat-card-name">Vlastní výběr</div>
  </button>

  {#each categories as cat (cat.id)}
    <button class="cat-card" onclick={() => goto(appUrl(cat.id))}>
      <div class="cat-card-icon">{cat.icon}</div>
      <div class="cat-card-name">{cat.name}</div>
    </button>
  {/each}
</div>

<style>
  .cat-grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 12px;
    width: 100%;
  }

  .cat-card {
    background: var(--card);
    border: 3px solid var(--border);
    border-radius: 18px;
    padding: 20px 12px;
    text-align: center;
    cursor: pointer;
    transition: all 0.2s;
    box-shadow: 0 4px 14px rgba(0, 0, 0, 0.05);
    font-family: inherit;
  }

  .cat-card:hover {
    transform: translateY(-3px);
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
    border-color: var(--blue);
  }

  .cat-card:active { transform: scale(0.96); }

  .cat-card.custom {
    grid-column: 1 / -1;
    border-color: var(--purple);
    background: linear-gradient(135deg, #F5F3FF, #EDE9FE);
  }

  .cat-card.custom:hover { border-color: var(--purple); box-shadow: 0 8px 24px rgba(167, 139, 250, 0.25); }
  .cat-card-icon { font-size: 2.5rem; margin-bottom: 6px; }
  .cat-card-name { font-family: 'Baloo 2', sans-serif; font-size: 1.1rem; font-weight: 600; color: var(--text); }

  @media (max-width: 500px) {
    .cat-card { padding: 14px 8px; }
    .cat-card-icon { font-size: 2rem; }
  }
</style>

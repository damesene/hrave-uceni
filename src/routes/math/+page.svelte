<script lang="ts">
  import { goto } from '$app/navigation';
  import { mathUrl } from '$lib/stores/math';
</script>

<div class="game-grid">
  <button class="game-card" onclick={() => goto(mathUrl('pyramids'))}>
    <div class="game-icon">🏔️</div>
    <div class="game-name">Pyramidy</div>
    <div class="game-desc">Sčítání a odčítání</div>
  </button>
</div>

<style>
  .game-grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 12px;
    width: 100%;
  }

  .game-card {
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

  .game-card:hover {
    transform: translateY(-3px);
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
    border-color: var(--blue);
  }

  .game-card:active { transform: scale(0.96); }

  .game-icon { font-size: 2.5rem; margin-bottom: 6px; }
  .game-name { font-family: 'Baloo 2', sans-serif; font-size: 1.1rem; font-weight: 600; color: var(--text); }
  .game-desc { font-size: 0.9rem; color: var(--text-light); margin-top: 4px; }

  @media (max-width: 500px) {
    .game-card { padding: 14px 8px; }
    .game-icon { font-size: 2rem; }
  }
</style>

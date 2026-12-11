<script lang="ts">
  import { goto } from '$app/navigation';
  import { mathUrl } from '#lib/stores/math.js';
</script>

<div class="cat-grid">
  <button class="cat-card special" data-testid="menu-learn" onclick={() => goto(mathUrl('learn'))}>
    <div class="cat-icon">📖</div>
    <div class="cat-name">Učení</div>
    <div class="cat-desc">Sčítání a odčítání s obrázky</div>
  </button>

  <button class="cat-card" data-testid="menu-pyramids" onclick={() => goto(mathUrl('pyramids'))}>
    <div class="cat-icon">▲</div>
    <div class="cat-name">Pyramidy</div>
    <div class="cat-desc">Sčítání a odčítání</div>
  </button>

  <button
    class="cat-card cauldron"
    data-testid="menu-cauldron"
    onclick={() => goto(mathUrl('cauldron'))}
  >
    <div class="cat-icon">🧙</div>
    <div class="cat-name">Čarodějův kotlík</div>
    <div class="cat-desc">Uvař lektvar podle receptu</div>
  </button>

  <button class="cat-card train" data-testid="menu-train" onclick={() => goto(mathUrl('train'))}>
    <div class="cat-icon">🚂</div>
    <div class="cat-name">Vlak</div>
    <div class="cat-desc">Odčítej s vagóny</div>
  </button>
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

  .cat-card:active {
    transform: scale(0.96);
  }

  .cat-card.special {
    grid-column: 1 / -1;
  }

  .cat-icon {
    font-size: 2.5rem;
    margin-bottom: 6px;
  }
  .cat-card:not(.special):not(.cauldron):not(.train) .cat-icon {
    color: #22c55e;
  }
  .cat-card.cauldron .cat-icon {
    color: #a78bfa;
  }
  .cat-card.train .cat-icon {
    color: #60a5fa;
  }
  .cat-name {
    font-family: 'Baloo 2', sans-serif;
    font-size: 1.1rem;
    font-weight: 600;
    color: var(--text);
  }
  .cat-desc {
    font-size: 0.85rem;
    color: var(--text-light);
    margin-top: 4px;
  }

  @media (max-width: 500px) {
    .cat-card {
      padding: 14px 8px;
    }
    .cat-icon {
      font-size: 2rem;
    }
  }
</style>

<script lang="ts">
  import { primaryLanguage } from '#lib/stores/game.js';

  function toggle() {
    primaryLanguage.update((l) => (l === 'cs' ? 'en' : 'cs'));
  }
</script>

<div class="lang-toggle">
  <button class="lang-btn" onclick={toggle}>
    {#if $primaryLanguage === 'cs'}
      🇨🇿 česky → 🇬🇧 anglicky
    {:else}
      🇬🇧 anglicky → 🇨🇿 česky
    {/if}
  </button>
</div>

<style>
  .lang-toggle {
    display: flex;
    justify-content: center;
    margin-bottom: 8px;
  }

  .lang-btn {
    padding: 8px 18px;
    border: 2px solid var(--border);
    border-radius: 50px;
    background: var(--card);
    font-family: 'Baloo 2', sans-serif;
    font-size: 0.95rem;
    font-weight: 600;
    color: var(--text);
    cursor: pointer;
    transition: all 0.2s;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.05);
  }

  .lang-btn:hover {
    border-color: var(--blue);
    transform: translateY(-1px);
  }
</style>

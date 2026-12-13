<script lang="ts">
  import { routes } from '#lib/routes.js';
  import { page } from '$app/state';
  import OwlGuide from '#lib/components/OwlGuide.svelte';
  import { dressedOwl } from '#lib/state/owl-outfit.js';
</script>

<svelte:head>
  <title>Hravé učení: něco se pokazilo</title>
</svelte:head>

<main class="error-page glass" data-testid="error-page" data-status={page.status}>
  <div class="error-owl"><OwlGuide worn={dressedOwl()} /></div>
  <h1>{page.status === 404 ? 'Tahle stránka tu není' : 'Něco se pokazilo'}</h1>
  {#if page.status !== 404 && page.error?.message}
    <p class="error-detail">{page.error.message}</p>
  {/if}
  <p>Zkus to prosím znovu, nebo se vrať na začátek.</p>
  <div class="error-actions">
    {#if page.status !== 404}
      <button class="btn btn-secondary" data-testid="error-retry" onclick={() => location.reload()}>
        🔄 Zkusit znovu
      </button>
    {/if}
    <a class="btn btn-primary" data-testid="error-home" href={routes.home()}>🏠 Domů</a>
  </div>
</main>

<style>
  .error-page {
    position: relative;
    z-index: 1;
    max-width: 520px;
    width: calc(100% - 32px);
    margin: 130px auto 40px;
    padding: 32px 24px;
    text-align: center;
    --glass-border-width: 3px;
    border-radius: var(--radius);
  }

  /*
   * The owl guide perched on the card: it stands above the card with its feet
   * on the top edge (144px wide, its feet 113px down; the padding is 32px).
   */
  .error-owl {
    width: 144px;
    margin: -116px auto 8px;
  }

  h1 {
    font-family: var(--font-display);
    font-size: 1.6rem;
    color: var(--text);
    margin: 8px 0 12px;
  }

  p {
    color: var(--text-light);
    margin: 8px 0;
  }

  .error-detail {
    font-size: 0.85rem;
  }

  .error-actions {
    display: flex;
    gap: 12px;
    justify-content: center;
    margin-top: 20px;
  }
</style>

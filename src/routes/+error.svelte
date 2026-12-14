<script lang="ts">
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
  <!-- The way back is the header's (PageLayout): home. -->
  {#if page.status === 404}
    <p>Ťukni nahoře na 🏠 a jsi zpátky na začátku.</p>
  {:else}
    <p>Zkus to prosím znovu, nebo se vrať na začátek.</p>
    <div class="error-actions">
      <button class="btn btn-primary" data-testid="error-retry" onclick={() => location.reload()}>
        🔄 Zkusit znovu
      </button>
    </div>
  {/if}
</main>

<style>
  .error-page {
    max-width: 520px;
    margin: 110px auto 20px;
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

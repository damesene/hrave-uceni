<script lang="ts">
  import { routes } from '#lib/routes.js';
  import { page } from '$app/state';
</script>

<svelte:head>
  <title>Hravé učení: něco se pokazilo</title>
</svelte:head>

<main class="error-page" data-testid="error-page" data-status={page.status}>
  <div class="error-icon">{page.status === 404 ? '🧭' : '🛠️'}</div>
  <h1>{page.status === 404 ? 'Tahle stránka tu není' : 'Něco se pokazilo'}</h1>
  {#if page.status !== 404 && page.error?.message}
    <p class="error-detail">{page.error.message}</p>
  {/if}
  <p>Zkus to prosím znovu, nebo se vrať na začátek.</p>
  <div class="error-actions">
    {#if page.status !== 404}
      <button class="btn" data-testid="error-retry" onclick={() => location.reload()}>
        🔄 Zkusit znovu
      </button>
    {/if}
    <a class="btn" data-testid="error-home" href={routes.home()}>🏠 Domů</a>
  </div>
</main>

<style>
  .error-page {
    position: relative;
    z-index: 1;
    max-width: 520px;
    margin: 80px auto;
    padding: 32px 24px;
    text-align: center;
    background: var(--card);
    border: 3px solid var(--border);
    border-radius: var(--radius);
    box-shadow: var(--shadow);
  }

  .error-icon {
    font-size: 3.5rem;
  }

  h1 {
    font-family: 'Baloo 2', sans-serif;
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

  .btn {
    padding: 10px 20px;
    border: none;
    border-radius: 50px;
    font-family: 'Baloo 2', sans-serif;
    font-size: 1rem;
    font-weight: 600;
    color: white;
    background: var(--primary);
    cursor: pointer;
    text-decoration: none;
  }
</style>

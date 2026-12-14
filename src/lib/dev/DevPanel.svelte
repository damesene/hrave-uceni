<script lang="ts">
  /**
   * The dev panel (`pnpm dev` only): a small 🛠️ button in the corner that
   * opens the actions of `actions.ts` by group, and on the login page the
   * one-tap "Přihlásit jako Test (dev)". Mounted by `installDev` outside the
   * app's tree; never in a build.
   */
  import { page } from '$app/state';
  import { routes } from '#lib/routes.js';
  import { account } from '#lib/state/account.svelte.js';
  import { ACTIONS, DEV_GROUPS, type DevAction } from './actions.js';
  import type { DevApp } from './app.js';
  import { DEV_MARKER } from './marker.js';

  let { app }: { app: DevApp } = $props();

  let open = $state(false);
  let busy = $state(false);
  let status = $state('');
  let toggle = $state<HTMLButtonElement>();

  const onLogin = $derived(page.url.pathname === routes.login());
  const groups = DEV_GROUPS.map((group) => ({
    group,
    actions: ACTIONS.filter((a) => a.group === group),
  })).filter((g) => g.actions.length);
  // The clock is plain data: read again after every action ("Další den" reloads nothing).
  // svelte-ignore state_referenced_locally
  let days = $state(app.clock.days);
  const day = $derived(days ? `+${days} d (${new Date().toLocaleDateString('cs-CZ')})` : 'dnes');

  async function run(action: DevAction) {
    if (busy) return;
    busy = true;
    status = `${action.label}…`;
    try {
      status = (await action.run(app)) ?? `${action.label}: hotovo`;
    } catch (e) {
      console.error('[dev]', e);
      status = `${action.label}: chyba (konzole)`;
    } finally {
      days = app.clock.days;
      busy = false;
    }
  }

  function keydown(e: KeyboardEvent) {
    if (e.key === 'Escape' && open) {
      open = false;
      toggle?.focus();
    }
  }
</script>

<svelte:window onkeydown={keydown} />

<div class="dev" data-dev={DEV_MARKER} data-testid="dev-panel">
  {#if onLogin && !account.loggedIn}
    <button
      class="btn btn-primary login"
      type="button"
      disabled={busy}
      onclick={() => run(ACTIONS.find((a) => a.id === 'login')!)}
    >
      Přihlásit jako Test (dev)
    </button>
  {/if}

  {#if open}
    <section id="dev-actions" class="panel" aria-label="Vývojářský panel">
      <p class="meta">
        {account.profile ? `Přihlášen: ${account.profile.login}` : 'Odhlášen'} · čas: {day}
      </p>
      {#each groups as g (g.group)}
        <div class="group" role="group" aria-label={g.group}>
          <span class="label">{g.group}</span>
          {#each g.actions as action (action.id)}
            <button
              class="btn btn-sm btn-secondary"
              type="button"
              disabled={busy}
              onclick={() => run(action)}
            >
              {action.label}
            </button>
          {/each}
        </div>
      {/each}
      <p class="status" aria-live="polite">{status}</p>
    </section>
  {/if}

  <button
    bind:this={toggle}
    class="toggle"
    type="button"
    aria-expanded={open}
    aria-controls="dev-actions"
    aria-label="Vývojářský panel"
    title="Vývojářský panel (jen pnpm dev)"
    onclick={() => (open = !open)}
  >
    🛠️
  </button>
</div>

<style>
  .dev {
    position: fixed;
    left: 8px;
    bottom: 8px;
    z-index: 1000;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 8px;
    font-family: var(--font-body);
    font-size: var(--fs-sm);
    color: var(--text);
  }

  .toggle {
    width: 44px;
    height: 44px;
    border-radius: var(--radius-pill);
    border: 1px solid var(--border-strong);
    background: var(--card-solid);
    box-shadow: var(--shadow-md);
    font-size: 1.2rem;
    cursor: pointer;
    opacity: 0.75;
  }

  .toggle:hover,
  .toggle:focus-visible,
  .toggle[aria-expanded='true'] {
    opacity: 1;
  }

  .panel {
    max-width: min(360px, calc(100vw - 16px));
    max-height: calc(100dvh - 72px);
    overflow: auto;
    padding: 10px 12px;
    border-radius: var(--radius-md);
    border: 1px solid var(--border-strong);
    background: var(--card-solid);
    box-shadow: var(--shadow-lg);
  }

  .group {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
    margin-block: 6px;
  }

  .label {
    min-width: 4.5em;
    color: var(--text-light);
    font-weight: 700;
  }

  .meta,
  .status {
    margin: 0;
    color: var(--text-light);
  }

  .status:empty {
    display: none;
  }
</style>

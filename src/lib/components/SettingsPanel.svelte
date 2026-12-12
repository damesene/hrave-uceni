<script lang="ts">
  import type { Snippet } from 'svelte';
  import { tick } from 'svelte';
  import { prefersReducedMotion } from 'svelte/motion';

  interface Props {
    children: Snippet;
  }

  let { children }: Props = $props();
  let open = $state(false);
  let panel: HTMLElement | undefined = $state();

  /** Opening shows the whole panel: it scrolls into view when it opens below the fold. */
  async function toggle() {
    open = !open;
    if (!open) return;
    await tick();
    panel?.scrollIntoView({
      block: 'nearest',
      behavior: prefersReducedMotion.current ? 'auto' : 'smooth',
    });
  }
</script>

<div class="settings-wrap">
  <button
    class="btn btn-secondary btn-sm settings-toggle"
    data-testid="settings-toggle"
    aria-expanded={open}
    onclick={toggle}
  >
    ⚙ Nastavení
    <span class="chevron" class:open>▾</span>
  </button>

  {#if open}
    <div class="settings-panel" bind:this={panel}>
      {@render children()}
    </div>
  {/if}
</div>

<style>
  .settings-wrap {
    display: flex;
    flex-direction: column;
    gap: 8px;
    width: 100%;
  }

  .settings-toggle {
    align-self: center;
  }

  .chevron {
    font-size: 1rem;
    line-height: 1;
    transition: transform 0.2s;
    display: inline-block;
  }

  .chevron.open {
    transform: rotate(180deg);
  }

  .settings-panel {
    display: flex;
    flex-direction: column;
    width: 100%;
    background: var(--glass-fill);
    backdrop-filter: var(--glass-blur);
    border: 1px solid var(--glass-border);
    border-radius: var(--radius-md);
    box-shadow: var(--glass-shadow);
    overflow: hidden;
  }
</style>

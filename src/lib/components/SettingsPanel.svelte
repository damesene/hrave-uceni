<script lang="ts">
  import type { Snippet } from 'svelte';

  interface Props {
    children: Snippet;
  }

  let { children }: Props = $props();
  let open = $state(false);
</script>

<div class="settings-wrap">
  <button class="settings-toggle" data-testid="settings-toggle" onclick={() => (open = !open)}>
    ⚙ Nastavení
    <span class="chevron" class:open>▾</span>
  </button>

  {#if open}
    <div class="settings-panel">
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
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 7px 16px;
    border: 2px solid var(--border);
    border-radius: 50px;
    background: var(--card);
    font-family: 'Baloo 2', sans-serif;
    font-size: 0.9rem;
    font-weight: 600;
    color: var(--text-light);
    cursor: pointer;
    transition: all 0.2s;
    align-self: flex-end;
  }

  .settings-toggle:hover {
    border-color: var(--blue);
    color: var(--text);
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
    background: var(--card);
    border: 2px solid var(--border);
    border-radius: 16px;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.05);
    overflow: hidden;
  }
</style>

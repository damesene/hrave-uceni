<script lang="ts">
  import type { Snippet } from 'svelte';

  interface Props {
    label: string;
    description?: string;
    children: Snippet;
  }

  let { label, description, children }: Props = $props();
</script>

<div class="setting-row">
  <div class="label-group">
    <span class="setting-label">{label}</span>
    {#if description}
      <span class="setting-desc">{description}</span>
    {/if}
  </div>
  {@render children()}
</div>

<style>
  .setting-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    /* A wide control (a long toggle on a phone) goes under its label instead of off the panel. */
    flex-wrap: wrap;
    gap: 8px 12px;
    padding: 14px 18px;
    border-top: 1px solid var(--border);
  }

  .setting-row:first-child {
    border-top: none;
  }

  .label-group {
    flex: 1 1 120px;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .setting-label {
    font-family: 'Nunito', sans-serif;
    font-size: 1rem;
    font-weight: 600;
    color: var(--text);
  }

  .setting-desc {
    font-family: 'Nunito', sans-serif;
    font-size: 0.8rem;
    color: var(--text-light);
  }
</style>

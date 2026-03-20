<script lang="ts">
  import type { Snippet } from 'svelte';

  interface Props {
    children: Snippet;
  }

  let { children }: Props = $props();
</script>

<div class="score-bar">
  {@render children()}
</div>

<style>
  .score-bar {
    display: flex;
    justify-content: center;
    gap: 24px;
    margin: 16px 0;
    font-family: 'Baloo 2', sans-serif;
    font-size: 1.1rem;
    font-weight: 600;
  }

  .score-bar :global(.score-item) {
    display: flex;
    align-items: center;
    gap: 6px;
    background: var(--card);
    padding: 8px 18px;
    border-radius: 50px;
    box-shadow: var(--shadow);
  }

  .score-bar :global(.score-item .emoji) {
    font-size: 1.3rem;
  }
</style>

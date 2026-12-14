<script lang="ts">
  import type { Snippet } from 'svelte';

  /** A dialog's choices, one column of `ChoiceRow`s (seeds, foods, the basket, tricks). */
  interface Props {
    children: Snippet;
    testid?: string;
  }
  let { children, testid }: Props = $props();
</script>

<ul class="choices" data-testid={testid}>
  {@render children()}
</ul>

<style>
  .choices {
    display: grid;
    gap: 8px;
    margin: 0;
    padding: 0;
    list-style: none;
    text-align: left;
  }
</style>

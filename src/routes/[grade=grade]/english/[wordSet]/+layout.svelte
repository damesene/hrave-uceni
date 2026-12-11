<script lang="ts">
  import type { LayoutProps } from './$types';

  let { data, children }: LayoutProps = $props();
</script>

<!-- A new word set remounts the game, which starts once from its props (plan 4.4). -->
{#key data.wordSetId}
  {@render children()}
{/key}

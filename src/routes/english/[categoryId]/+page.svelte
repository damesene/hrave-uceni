<script lang="ts">
  import { page } from '$app/state';
  import { categories, findCategory, appUrl } from '#lib/stores/game.js';
  import { goto } from '$app/navigation';
  import GameMenu from '#lib/components/GameMenu.svelte';

  const category = $derived(findCategory(page.params.categoryId ?? '', $categories));

  $effect(() => {
    if ($categories.length > 0 && !category) goto(appUrl());
  });
</script>

{#if category}
  <GameMenu {category} />
{/if}

<script lang="ts">
  import { page } from '$app/stores';
  import { categories, findCategory, appUrl } from '$lib/stores/game';
  import { goto } from '$app/navigation';
  import Learn from '$lib/components/Learn.svelte';

  const categoryId = $derived($page.params.categoryId);
  const category = $derived(findCategory(categoryId, $categories));

  $effect(() => {
    if ($categories.length > 0 && !category) goto(appUrl());
  });
</script>

{#if category}
  <Learn words={category.words} {categoryId} />
{/if}

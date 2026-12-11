<script lang="ts">
  import { page } from '$app/state';
  import { categories, findCategory, appUrl } from '#lib/stores/game.js';
  import { goto } from '$app/navigation';
  import SpeechRecognition from '#lib/components/SpeechRecognition.svelte';

  const categoryId = $derived(page.params.categoryId ?? '');
  const category = $derived(findCategory(categoryId, $categories));

  $effect(() => {
    if ($categories.length > 0 && !category) goto(appUrl());
  });
</script>

{#if category}
  <SpeechRecognition words={category.words} {categoryId} />
{/if}

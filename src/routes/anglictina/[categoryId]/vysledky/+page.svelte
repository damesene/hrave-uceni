<script lang="ts">
  import { page } from '$app/stores';
  import Results from '$lib/components/Results.svelte';

  const categoryId = $derived($page.params.categoryId);
  const correct    = $derived(Number($page.url.searchParams.get('correct')) || 0);
  const total      = $derived(Number($page.url.searchParams.get('total'))   || 0);
</script>

{#if total > 0}
  <Results {correct} {total} {categoryId} />
{/if}

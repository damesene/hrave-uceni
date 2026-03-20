<script lang="ts">
  import { page } from '$app/stores';
  import { customWords, appUrl } from '$lib/stores/game';
  import { goto } from '$app/navigation';
  import MemoryChain from '$lib/components/MemoryChain.svelte';

  const selectionId = $derived($page.params.selectionId ?? 'latest');

  $effect(() => {
    if ($customWords.length === 0) goto(appUrl('custom'));
  });
</script>

{#if $customWords.length > 0}
  <MemoryChain words={$customWords} categoryId={`custom/${selectionId}`} />
{/if}

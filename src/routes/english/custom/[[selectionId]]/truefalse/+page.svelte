<script lang="ts">
  import { page } from '$app/state';
  import { customWords, appUrl } from '#lib/stores/game.js';
  import { goto } from '$app/navigation';
  import TrueFalse from '#lib/components/TrueFalse.svelte';

  const selectionId = $derived(page.params.selectionId ?? 'latest');

  $effect(() => {
    if ($customWords.length === 0) goto(appUrl('custom'));
  });
</script>

{#if $customWords.length > 0}
  <TrueFalse words={$customWords} categoryId={`custom/${selectionId}`} />
{/if}

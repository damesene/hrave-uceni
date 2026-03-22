<script lang="ts">
  import { page } from '$app/stores';
  import { customWords, appUrl } from '$lib/stores/game';
  import { goto } from '$app/navigation';
  import SpeechRecognition from '$lib/components/SpeechRecognition.svelte';

  const selectionId = $derived($page.params.selectionId ?? 'latest');

  $effect(() => {
    if ($customWords.length === 0) goto(appUrl('custom'));
  });
</script>

{#if $customWords.length > 0}
  <SpeechRecognition words={$customWords} categoryId={`custom/${selectionId}`} />
{/if}

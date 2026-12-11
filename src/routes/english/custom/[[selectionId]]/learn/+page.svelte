<script lang="ts">
  import { customWords, appUrl } from '#lib/stores/game.js';
  import { goto } from '$app/navigation';
  import Learn from '#lib/components/Learn.svelte';

  $effect(() => {
    if ($customWords.length === 0) goto(appUrl('custom'));
  });
</script>

{#if $customWords.length > 0}
  <Learn words={$customWords} />
{/if}

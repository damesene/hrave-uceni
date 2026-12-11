<script lang="ts">
  import { page } from '$app/state';
  import { goto } from '$app/navigation';
  import { mathUrl, mathLearnMax, mathLearnCount } from '#lib/stores/math.js';
  import MathLearnGame from '#lib/components/MathLearnGame.svelte';

  const type = $derived(page.params.type);
  const validType = $derived(type === 'addition' || type === 'subtraction' ? type : null);

  $effect(() => {
    if (!validType) goto(mathUrl('learn'));
  });
</script>

{#if validType}
  <MathLearnGame kind={validType} maxNum={$mathLearnMax} count={$mathLearnCount} />
{/if}

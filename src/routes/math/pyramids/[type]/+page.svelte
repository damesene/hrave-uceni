<script lang="ts">
  import { page } from '$app/state';
  import { goto } from '$app/navigation';
  import {
    mathUrl,
    mathPyramidMax,
    mathPyramidDifficulty,
    mathPyramidNoDuplicates,
  } from '#lib/stores/math.js';
  import Pyramid from '#lib/components/Pyramid.svelte';

  type PyrType = 'addition' | 'subtraction' | 'mixed';
  const type = $derived(page.params.type as PyrType);

  $effect(() => {
    if (type !== 'addition' && type !== 'subtraction' && type !== 'mixed')
      goto(mathUrl('pyramids'));
  });
</script>

{#if type === 'addition' || type === 'subtraction' || type === 'mixed'}
  <Pyramid
    kind={type}
    maxNum={$mathPyramidMax}
    difficulty={$mathPyramidDifficulty}
    noDuplicates={$mathPyramidNoDuplicates}
  />
{/if}

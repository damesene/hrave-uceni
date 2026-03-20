<script lang="ts">
  import { page } from '$app/stores';
  import Results from '$lib/components/Results.svelte';

  const selectionId = $derived($page.params.selectionId ?? 'latest');
  const correct   = $derived(Number($page.url.searchParams.get('correct') ?? 0));
  const total     = $derived(Number($page.url.searchParams.get('total') ?? 0));
  const timeParam = $derived($page.url.searchParams.get('time'));
  const time      = $derived(timeParam !== null ? Number(timeParam) : undefined);
  const mode       = $derived($page.url.searchParams.get('mode'));
  const timeThresholds = $derived<[number, number]>(mode === 'truefalse' ? [20, 40] : [120, 240]);
  const timeResultText = $derived(mode === 'truefalse' ? `${correct} z ${total} správně` : `Všech ${total} párů`);
</script>

{#if total > 0}
  <Results {correct} {total} categoryId={`custom/${selectionId}`} {time} {timeThresholds} {timeResultText} />
{/if}

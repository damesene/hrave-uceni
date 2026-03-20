<script lang="ts">
  import { page } from '$app/stores';
  import Results from '$lib/components/Results.svelte';
  import type { ScoringMode } from '$lib/data/scoring';

  const selectionId = $derived($page.params.selectionId ?? 'latest');
  const correct     = $derived(Number($page.url.searchParams.get('correct') ?? 0));
  const total       = $derived(Number($page.url.searchParams.get('total') ?? 0));
  const timeParam   = $derived($page.url.searchParams.get('time'));
  const time        = $derived(timeParam !== null ? Number(timeParam) : undefined);
  const mode        = $derived(($page.url.searchParams.get('mode') || 'score') as ScoringMode);
</script>

{#if total > 0}
  <Results {correct} {total} categoryId={`custom/${selectionId}`} {time} {mode} />
{/if}

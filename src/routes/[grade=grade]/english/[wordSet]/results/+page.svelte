<script lang="ts">
  import { goto } from '$app/navigation';
  import Results from '#lib/components/Results.svelte';
  import { routes } from '#lib/routes.js';
  import type { PageProps } from './$types';

  let { data }: PageProps = $props();
</script>

<Results
  result={data.result}
  onmenu={() => goto(routes.english.wordSet(data.grade, data.wordSetId))}
/>

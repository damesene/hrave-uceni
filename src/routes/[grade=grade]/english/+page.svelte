<script lang="ts">
  import { goto } from '$app/navigation';
  import CategoryGrid from '#lib/components/CategoryGrid.svelte';
  import { routes } from '#lib/routes.js';
  import type { PageProps } from './$types';

  let { data }: PageProps = $props();
</script>

<CategoryGrid
  categories={data.categories}
  onselect={(id) => goto(routes.english.wordSet(data.grade, id))}
  oncustom={() => goto(routes.english.picker(data.grade))}
/>

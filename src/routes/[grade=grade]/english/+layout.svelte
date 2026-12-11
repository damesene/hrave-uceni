<script lang="ts">
  import { page } from '$app/state';
  import SubjectShell from '#lib/components/SubjectShell.svelte';
  import { subjectTitle } from '#lib/curriculum/games.js';
  import { keepScrollArea } from '#lib/scroll-area.js';
  import { subjectHeader } from '#lib/subject-header.js';
  import type { LayoutProps } from './$types';

  let { data, children }: LayoutProps = $props();

  // Pages below override back and subtitle in their load data.
  const header = $derived(subjectHeader(data.grade, page.data));

  let scroller = $state<HTMLElement>();
  keepScrollArea(() => scroller);
</script>

<svelte:head>
  <title>Angličtina hravě: slovíčka pro děti</title>
</svelte:head>

<SubjectShell title={subjectTitle('english')} {...header} bind:scroller>
  <!-- Pages read the grade once (settings, selection): another grade remounts them. -->
  {#key data.grade}
    {@render children()}
  {/key}
</SubjectShell>

<script lang="ts">
  import type { Snippet } from 'svelte';
  import { page } from '$app/state';
  import SubjectShell from '#lib/components/SubjectShell.svelte';
  import { subjectTitle } from '#lib/curriculum/games.js';
  import { routes } from '#lib/routes.js';
  import type { LayoutData } from './$types';

  let { data, children }: { data: LayoutData; children: Snippet } = $props();

  // Pages below override back and subtitle in their load data.
  const back = $derived(page.data.back ?? data.back);
</script>

<svelte:head>
  <title>Angličtina hravě: slovíčka pro děti</title>
</svelte:head>

<SubjectShell
  title={subjectTitle('english')}
  subtitle={page.data.subtitle}
  {back}
  home={back === routes.home()}
>
  {@render children()}
</SubjectShell>

<script lang="ts">
  import type { Snippet } from 'svelte';
  import { page } from '$app/state';
  import SubjectShell from '#lib/components/SubjectShell.svelte';
  import { subjectTitle } from '#lib/curriculum/games.js';
  import { routes } from '#lib/routes.js';
  import type { LayoutData } from './$types';

  let { data, children }: { data: LayoutData; children: Snippet } = $props();

  // Sections and games override back and subtitle in their load data.
  const back = $derived(page.data.back ?? data.back);
</script>

<svelte:head>
  <title>Matematika hravě</title>
</svelte:head>

<SubjectShell
  title={subjectTitle('math')}
  subtitle={page.data.subtitle}
  {back}
  home={back === routes.home()}
>
  {@render children()}
</SubjectShell>

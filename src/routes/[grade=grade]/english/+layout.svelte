<script lang="ts">
  import type { Snippet } from 'svelte';
  import { page } from '$app/state';
  import SubjectShell from '#lib/components/SubjectShell.svelte';
  import { subjectTitle } from '#lib/curriculum/games.js';
  import { getGrade } from '#lib/curriculum/index.js';
  import { routes } from '#lib/routes.js';
  import type { LayoutData } from './$types';

  let { data, children }: { data: LayoutData; children: Snippet } = $props();

  // Pages below override back and subtitle in their load data.
  const back = $derived(page.data.back ?? data.back);
  // The grade first, then the category or section ("1. třída · Unit 1 – Škola").
  const subtitle = $derived(
    [getGrade(data.grade).name, page.data.subtitle].filter(Boolean).join(' · '),
  );
</script>

<svelte:head>
  <title>Angličtina hravě: slovíčka pro děti</title>
</svelte:head>

<SubjectShell
  title={subjectTitle('english')}
  {subtitle}
  {back}
  home={back === routes.gradeHome(data.grade)}
>
  <!-- Pages read the grade once (settings, selection): another grade remounts them. -->
  {#key data.grade}
    {@render children()}
  {/key}
</SubjectShell>

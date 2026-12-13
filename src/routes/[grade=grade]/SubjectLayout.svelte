<script lang="ts">
  import type { Snippet } from 'svelte';
  import { page } from '$app/state';
  import SubjectShell from '#lib/components/SubjectShell.svelte';
  import type { GradeId } from '#lib/curriculum/grades.js';
  import type { SubjectId } from '#lib/curriculum/types.js';
  import { pageTransitions, slowNavigation } from '#lib/page-motion.svelte.js';
  import { keepScrollArea } from '#lib/scroll-area.js';
  import { claimPlayGrade } from '#lib/state/account.svelte.js';
  import { subjectHeader } from '#lib/subject-header.js';

  /**
   * Every subject's layout (`<subject>/+layout.svelte` renders only this): the
   * shell with its header from the load data, the scroll area kept per page,
   * the content fading in on a page change, the skeleton on a slow load and the
   * motif on menus only.
   * One component, so a new subject cannot miss any of it (layouts.test.ts).
   */
  interface Props {
    subject: SubjectId;
    grade: GradeId;
    children: Snippet;
  }

  let { subject, grade, children }: Props = $props();

  // Pages below override back and subtitle in their load data.
  const header = $derived(subjectHeader(grade, page.data));

  let scroller = $state<HTMLElement>();
  keepScrollArea(() => scroller);
  pageTransitions(() => scroller);
  const slow = slowNavigation();

  // Games record for a logged-in child only in the account's grade (accounts plan).
  // The cleanup releases only this layout's claim: going from one subject to
  // another, the next layout claims before this one is destroyed.
  $effect.pre(() => claimPlayGrade(grade));
</script>

<!-- Games (load data `play`) show the plain sky: nothing moves behind the task. -->
<SubjectShell
  {subject}
  {...header}
  motif={!page.data.play}
  motifWords={page.data.motifWords}
  motifSeed={grade}
  loading={slow.current}
  bind:scroller
>
  <!-- Pages read the grade once (settings, selection): another grade remounts them. -->
  {#key grade}
    {@render children()}
  {/key}
</SubjectShell>

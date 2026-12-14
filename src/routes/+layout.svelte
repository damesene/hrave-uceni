<script lang="ts">
  import '#lib/styles/global.css';
  import Waves from '#lib/components/Waves.svelte';
  import AppMenu from '#lib/components/AppMenu.svelte';
  import PageSkeleton from '#lib/components/PageSkeleton.svelte';
  import { goto } from '$app/navigation';
  import { navigating, page } from '$app/state';
  import { onMount } from 'svelte';
  import SubjectShell from '#lib/components/SubjectShell.svelte';
  import { getGrade, isGradeId } from '#lib/curriculum/index.js';
  import { routes } from '#lib/routes.js';
  import { inPageShell, routeSubject } from '#lib/subject-route.js';
  import PageLayout from './PageLayout.svelte';
  import { slowNavigation } from '#lib/page-motion.svelte.js';
  import { theme } from '#lib/state/theme.svelte.js';
  import { account, logOut, startAccount } from '#lib/state/account.svelte.js';
  import { storedGrade } from '#lib/state/grade.svelte.js';
  import type { Snippet } from 'svelte';

  let { children }: { children: Snippet } = $props();

  /**
   * Entering a subject from outside (the grade page) waits for its content: the
   * subject's own shell (header with the back link, its motif) shows with the
   * skeleton in place of the page. Inside a subject its own layout shows one
   * under the header. Elsewhere a skeleton with a header bar.
   */
  const slow = slowNavigation();
  const inSubject = $derived(routeSubject(page.route.id) !== null);
  /** A page outside the subjects with the header (and the error page): the shell is drawn here. */
  const shelled = $derived(!!page.error || inPageShell(page.route.id));
  // A shell shows its own skeleton under its header.
  const loading = $derived(slow.current && !inSubject && !shelled);
  const target = $derived.by(() => {
    const to = navigating.to;
    const subject = routeSubject(to?.route.id);
    const grade = to?.params?.grade;
    return subject && grade && isGradeId(grade) ? { subject, grade } : null;
  });

  /** The grade the menu's links lead to: the page's own, else the stored one. */
  const menuGrade = $derived.by(() => {
    const grade = page.params.grade;
    return grade && isGradeId(grade) ? grade : storedGrade.value;
  });

  /** Logging out from the menu: "Můj pokrok" and its pages go to the grade, others stay. */
  async function menuLogout() {
    const grade = menuGrade;
    await logOut();
    if (grade && page.route.id?.startsWith('/[grade=grade]/me'))
      await goto(routes.gradeHome(grade));
  }

  // The page as index.html shows it before the app starts (app.html): gone once the app is here.
  onMount(() => document.getElementById('boot')?.remove());
  // Logged in: the progress, once per app start. Logged out: nothing (no request).
  onMount(startAccount);

  $effect(() => {
    const tod = theme.timeOfDay;
    document.body.classList.remove('morning', 'afternoon', 'evening', 'night');
    document.body.classList.add(tod);
  });
</script>

{#if loading && target}
  <SubjectShell
    subject={target.subject}
    gradeName={getGrade(target.grade).name}
    section=""
    back={routes.gradeHome(target.grade)}
    home
    loading
  />
{:else if loading}<PageSkeleton header />{/if}
<div class="page" class:hidden={loading}>
  {#if shelled}
    <PageLayout>{@render children()}</PageLayout>
  {:else}
    {@render children()}
  {/if}
</div>
<!-- Every shell (a subject's, PageLayout's) draws its own waves; the grade page has none. -->
{#if !inSubject && !shelled && !(loading && target)}<Waves />{/if}
<AppMenu
  profile={account.profile}
  loginHref={routes.login(menuGrade ?? undefined)}
  meHref={menuGrade ? routes.me(menuGrade) : null}
  onlogout={menuLogout}
/>

<style>
  .page {
    display: contents;
  }
  .page.hidden {
    display: none;
  }
</style>

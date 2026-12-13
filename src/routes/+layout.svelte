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
  import { routeSubject } from '#lib/subject-route.js';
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
  const loading = $derived(slow.current && !inSubject);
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
  {@render children()}
</div>
<!-- A subject's shell draws its own waves, over its motif; an error page (404,
     broken content) renders without the shell, so the root draws them. -->
{#if (!inSubject || page.error) && !(loading && target)}<Waves />{/if}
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

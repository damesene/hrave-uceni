<script lang="ts">
  import type { Snippet } from 'svelte';
  import { page } from '$app/state';
  import PageShell from '#lib/components/PageShell.svelte';
  import { isGradeId } from '#lib/curriculum/index.js';
  import { pageTransitions, slowNavigation } from '#lib/page-motion.svelte.js';
  import { keepScrollArea } from '#lib/scroll-area.js';
  import { account } from '#lib/state/account.svelte.js';
  import { errorHeader, pageHeader } from '#lib/subject-header.js';

  /**
   * Every page outside the subjects with the header ("Můj pokrok" and its pages,
   * the login, the grade picker, the error page; `inPageShell`), rendered by the
   * root layout, so moving between them keeps the header: the shell without a
   * subject accent, its header from the load data (`title`, `titleEmoji`,
   * `back`, `subtitle`, `balance`), the scroll area kept per page, the content
   * lifted in on a page change and the skeleton on a slow load, as SubjectLayout.
   */
  let { children }: { children: Snippet } = $props();

  const grade = $derived.by(() => {
    const g = page.params.grade;
    return g && isGradeId(g) ? g : null;
  });
  const header = $derived(page.error ? errorHeader(page.status) : pageHeader(grade, page.data));
  const balance = $derived(page.data.balance && !page.error ? (account.wallet?.acorns ?? 0) : null);

  let scroller = $state<HTMLElement>();
  keepScrollArea(() => scroller);
  pageTransitions(() => scroller);
  const slow = slowNavigation();
</script>

<PageShell
  {...header}
  {balance}
  wide={!page.error && !!page.data.wide}
  loading={slow.current}
  bind:scroller
>
  {@render children()}
</PageShell>

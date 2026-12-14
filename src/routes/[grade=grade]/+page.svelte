<script lang="ts">
  import type { PageProps } from './$types';
  import LandingCard from '#lib/components/LandingCard.svelte';
  import LandingScene from '#lib/components/LandingScene.svelte';
  import { describe } from '#lib/curriculum/games.js';
  import { EMPTY_GRADE, getGrade, gradeSubjects, hubGames } from '#lib/curriculum/index.js';
  import { routes } from '#lib/routes.js';
  import { account } from '#lib/state/account.svelte.js';

  let { data }: PageProps = $props();

  const gradeName = $derived(getGrade(data.grade).name);
  const subjects = $derived(gradeSubjects(data.grade));
</script>

<svelte:head>
  <title>Hravé učení: {gradeName}</title>
</svelte:head>

<LandingScene
  prompt={subjects.length > 0 ? 'Vyber si, co chceš procvičovat:' : ''}
  wide
  owlHref={account.loggedIn ? routes.me(data.grade) : undefined}
>
  {#snippet top()}
    <a
      class="btn btn-secondary btn-sm grade-badge"
      href={routes.grades()}
      data-testid="grade-badge"
    >
      🎒 {gradeName} · <span>změnit</span>
    </a>
  {/snippet}
  {#each subjects as subject (subject.id)}
    <LandingCard
      href={routes.subjectHome(data.grade, subject.id)}
      icon={subject.icon}
      name={subject.name}
      description={describe(subject, 'cs')}
      testid="subject-{subject.id}"
      subject={subject.id}
      games={hubGames(data.grade, subject.id)}
    />
  {:else}
    <!-- D3: a grade without subjects yet. The scene's owl is the only one. -->
    <div class="empty glass" data-testid="grade-empty">
      <p>{EMPTY_GRADE}</p>
    </div>
  {/each}
</LandingScene>

<style>
  /* On a glass card, as the 404 page's text. */
  .empty {
    grid-column: 1 / -1;
    justify-self: center;
    width: 100%;
    max-width: 420px;
    /* No prompt above it: its own space under the grade badge. */
    margin-top: 20px;
    padding: 24px;
    text-align: center;
    font-family: var(--font-display);
    font-size: 1.3rem;
    font-weight: 700;
    color: var(--text);
    border-radius: var(--radius-lg);
  }

  .grade-badge {
    margin-top: 8px;
  }

  .grade-badge span {
    color: var(--accent-ink);
    text-decoration: underline;
    text-underline-offset: 3px;
  }
</style>

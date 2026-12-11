<script lang="ts">
  import type { PageProps } from './$types';
  import LandingCard from '#lib/components/LandingCard.svelte';
  import LandingScene from '#lib/components/LandingScene.svelte';
  import { describe } from '#lib/curriculum/games.js';
  import { EMPTY_GRADE, getGrade, gradeSubjects } from '#lib/curriculum/index.js';
  import { routes } from '#lib/routes.js';

  let { data }: PageProps = $props();

  const gradeName = $derived(getGrade(data.grade).name);
  const subjects = $derived(gradeSubjects(data.grade));
</script>

<svelte:head>
  <title>Hravé učení: {gradeName}</title>
</svelte:head>

<LandingScene prompt={subjects.length > 0 ? 'Vyber si, co chceš procvičovat:' : ''}>
  {#snippet top()}
    <a class="grade-badge" href={routes.grades()} data-testid="grade-badge">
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
    />
  {:else}
    <!-- D3: a grade without subjects yet. -->
    <p class="empty" data-testid="grade-empty">{EMPTY_GRADE}</p>
  {/each}
</LandingScene>

<style>
  .empty {
    grid-column: 1 / -1;
    text-align: center;
    font-family: 'Baloo 2', sans-serif;
    font-size: 1.2rem;
    color: var(--text-light);
  }

  .grade-badge {
    margin-top: 8px;
    padding: 6px 16px;
    border-radius: 50px;
    background: var(--card);
    border: 2px solid var(--border);
    font-family: 'Baloo 2', sans-serif;
    font-weight: 600;
    color: var(--text);
    text-decoration: none;
  }

  .grade-badge:focus-visible {
    outline: 3px solid var(--blue);
    outline-offset: 3px;
  }

  .grade-badge span {
    color: var(--primary);
    text-decoration: underline;
  }
</style>

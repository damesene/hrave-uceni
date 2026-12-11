<script lang="ts">
  import { goto } from '$app/navigation';
  import LandingCard from '#lib/components/LandingCard.svelte';
  import LandingScene from '#lib/components/LandingScene.svelte';
  import { GRADES, type GradeId } from '#lib/curriculum/grades.js';
  import { gradeOffer } from '#lib/curriculum/index.js';
  import { routes } from '#lib/routes.js';
  import { storedGrade } from '#lib/state/grade.svelte.js';

  /** The only place the stored grade changes (D11). */
  function choose(grade: GradeId) {
    storedGrade.value = grade;
    goto(routes.gradeHome(grade));
  }
</script>

<svelte:head>
  <title>Hravé učení: výběr třídy</title>
</svelte:head>

<LandingScene prompt="Do které třídy chodíš?">
  {#snippet top()}
    {#if storedGrade.value}
      <a class="back" href={routes.gradeHome(storedGrade.value)} data-testid="grades-back">
        ⬅ Zpět
      </a>
    {/if}
  {/snippet}
  {#each GRADES as grade (grade.id)}
    <LandingCard
      icon="🎒"
      name={grade.name}
      description={gradeOffer(grade.id)}
      testid="grade-{grade.id}"
      active={storedGrade.value === grade.id}
      onclick={() => choose(grade.id)}
    />
  {/each}
</LandingScene>

<style>
  .back {
    margin-top: 8px;
    font-family: 'Baloo 2', sans-serif;
    font-weight: 600;
    color: var(--primary);
  }

  .back:focus-visible {
    outline: 3px solid var(--blue);
    outline-offset: 3px;
  }
</style>

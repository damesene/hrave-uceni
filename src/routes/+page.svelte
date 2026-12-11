<script lang="ts">
  import { describe, SUBJECTS } from '#lib/curriculum/games.js';
  import { GRADE, routes } from '#lib/routes.js';
  import Owl from '#lib/components/Owl.svelte';
  import SkyScene from '#lib/components/SkyScene.svelte';

  let mouseX = $state(0);
  let mouseY = $state(0);

  function handleMouseMove(e: MouseEvent) {
    mouseX = e.clientX;
    mouseY = e.clientY;
  }
</script>

<svelte:window onmousemove={handleMouseMove} />

<svelte:head>
  <title>Hravé učení</title>
</svelte:head>

<div class="landing">
  <SkyScene>
    <Owl {mouseX} {mouseY} />
  </SkyScene>
  <h1>Hravé <span>učení</span></h1>
  <p class="subtitle">Vyber si, co chceš procvičovat:</p>

  <div class="app-grid">
    {#each SUBJECTS as subject (subject.id)}
      <a
        class="app-card"
        href={routes.subjectHome(GRADE, subject.id)}
        data-testid="subject-{subject.id}"
      >
        <div class="app-card-icon">{subject.icon}</div>
        <div class="app-card-name">{subject.name}</div>
        <div class="app-card-desc">{describe(subject, 'cs')}</div>
      </a>
    {/each}
  </div>
</div>

<style>
  .landing {
    max-width: 700px;
    margin: 0 auto;
    padding: 20px;
    height: 100dvh;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: flex-start;
    overflow: hidden;
  }

  h1 {
    font-family: 'Baloo 2', sans-serif;
    font-size: 2.4rem;
    color: var(--text);
    text-align: center;
    line-height: 1.2;
    margin-top: -10px;
  }

  h1 span {
    color: var(--primary);
  }

  .subtitle {
    font-size: 1.1rem;
    color: var(--text-light);
    margin-top: 6px;
    margin-bottom: 24px;
    text-align: center;
  }

  .app-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
    gap: 16px;
    width: 100%;
  }

  .app-card {
    background: var(--card);
    border: 3px solid var(--border);
    border-radius: 20px;
    padding: 32px 20px;
    text-align: center;
    cursor: pointer;
    transition: all 0.2s;
    box-shadow: 0 4px 14px rgba(0, 0, 0, 0.05);
    text-decoration: none;
    color: inherit;
  }

  .app-card:hover {
    transform: translateY(-4px);
    box-shadow: 0 10px 28px rgba(0, 0, 0, 0.12);
    border-color: var(--blue);
  }

  .app-card:active {
    transform: scale(0.96);
  }
  .app-card-icon {
    font-size: 3.5rem;
    margin-bottom: 10px;
  }
  .app-card-name {
    font-family: 'Baloo 2', sans-serif;
    font-size: 1.4rem;
    font-weight: 700;
    color: var(--text);
  }
  .app-card-desc {
    font-size: 0.9rem;
    color: var(--text-light);
    margin-top: 4px;
  }

  @media (max-width: 500px) {
    h1 {
      font-size: 1.8rem;
    }
    .app-card {
      padding: 24px 14px;
    }
    .app-card-icon {
      font-size: 2.8rem;
    }
  }
</style>

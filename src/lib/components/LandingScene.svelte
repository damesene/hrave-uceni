<script lang="ts">
  import type { Snippet } from 'svelte';
  import Owl from '#lib/components/Owl.svelte';
  import SkyScene from '#lib/components/SkyScene.svelte';

  interface Props {
    /** The line under the title; empty hides it. */
    prompt?: string;
    /** Shown above the cards (the grade badge). */
    top?: Snippet;
    /** The cards. */
    children: Snippet;
  }

  let { prompt = '', top, children }: Props = $props();

  let mouseX = $state(0);
  let mouseY = $state(0);

  function handleMouseMove(e: MouseEvent) {
    mouseX = e.clientX;
    mouseY = e.clientY;
  }
</script>

<svelte:window onmousemove={handleMouseMove} />

<div class="landing">
  <SkyScene>
    <Owl {mouseX} {mouseY} />
  </SkyScene>
  <h1>Hravé <span>učení</span></h1>
  {@render top?.()}
  {#if prompt}
    <p class="subtitle">{prompt}</p>
  {/if}
  <div class="app-grid">
    {@render children()}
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
    /* A phone on its side or with large text may need to scroll the cards. */
    overflow-x: hidden;
    overflow-y: auto;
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
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 180px), 1fr));
    gap: 16px;
    width: 100%;
  }

  @media (max-width: 500px) {
    h1 {
      font-size: 1.8rem;
    }
  }

  /* Phones: one big card per row (LandingCard lays it out beside its icon). */
  @media (max-width: 640px) {
    .app-grid {
      grid-template-columns: minmax(0, 1fr);
    }
  }
</style>

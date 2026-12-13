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
    /** Up to three cards in a row on wide screens (the grade hub). */
    wide?: boolean;
    /** The owl in the sky; the landing owl by default ("Můj pokrok" dresses it). */
    owl?: Snippet;
  }

  let { prompt = '', top, children, wide = false, owl }: Props = $props();

  let mouseX = $state(0);
  let mouseY = $state(0);

  function handleMouseMove(e: MouseEvent) {
    mouseX = e.clientX;
    mouseY = e.clientY;
  }
</script>

<svelte:window onmousemove={handleMouseMove} />

<div class="landing" class:wide>
  <SkyScene>
    {#if owl}
      {@render owl()}
    {:else}
      <Owl {mouseX} {mouseY} />
    {/if}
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
    font-family: var(--font-display);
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

  .landing.wide {
    max-width: 1000px;
  }
  @media (min-width: 641px) {
    .wide .app-grid {
      grid-template-columns: repeat(auto-fit, minmax(260px, 300px));
      justify-content: center;
    }
  }
  .app-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 180px), 1fr));
    gap: 16px;
    width: 100%;
    /* Room under the last card, so scrolled to the end it is never clipped. */
    padding-bottom: 24px;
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

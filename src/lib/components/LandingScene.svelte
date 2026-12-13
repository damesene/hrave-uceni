<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { ResolvedPathname } from '$app/types';
  import OwlGuide from '#lib/components/OwlGuide.svelte';
  import { dressedOwl } from '#lib/state/owl-outfit.js';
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
    /**
     * The owl in the sky ("Můj pokrok" has its own). By default the owl in
     * what a logged-in child's owl wears (`dressedOwl`, as on the menus;
     * logged out the plain owl).
     */
    owl?: Snippet;
    /**
     * Where a tap on the default owl goes ("Můj pokrok" of a logged-in child);
     * without it a tap makes the owl wave, and nothing else.
     */
    owlHref?: ResolvedPathname;
    /**
     * Inside a page with the header (PageShell: the picker, the login, "Můj
     * pokrok" and its pages): the header names the page, so no big title, and
     * the shell's content area scrolls, not the scene.
     */
    framed?: boolean;
  }

  let { prompt = '', top, children, wide = false, owl, owlHref, framed = false }: Props = $props();

  /** What a logged-in child's owl wears; logged out undefined: the plain owl. */
  const worn = $derived(dressedOwl());

  /** Taps so far: each plays the wave once more (a new key restarts it). */
  let waves = $state(0);
</script>

<div class="landing" class:wide class:framed>
  <SkyScene>
    {#if owl}
      {@render owl()}
    {:else if owlHref}
      <a class="landing-owl" href={owlHref} aria-label="Sova: Můj pokrok" data-testid="landing-owl">
        <OwlGuide {worn} />
      </a>
    {:else}
      <button
        class="landing-owl"
        type="button"
        aria-label="Sova"
        onclick={() => waves++}
        data-testid="landing-owl"
      >
        {#key waves}
          <OwlGuide {worn} play={waves > 0 ? 'wave' : null} />
        {/key}
      </button>
    {/if}
  </SkyScene>
  {#if !framed}<h1>Hravé <span>učení</span></h1>{/if}
  {@render top?.()}
  {#if prompt}
    <p class="subtitle">{prompt}</p>
  {/if}
  <div class="app-grid">
    {@render children()}
  </div>
</div>

<style>
  /* The owl in the sky: a plain link or button around the drawing. */
  .landing-owl {
    display: block;
    /* The owl's body as large as the old landing owl's (120px, 90px on phones): the
       drawing has room for wings and props around it (viewBox 240 wide). */
    width: 144px;
    padding: 0;
    border: 0;
    background: none;
    border-radius: 50%;
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
  }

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

  /* In the shell: its content area has the width, the padding and the scrolling. */
  .landing.framed {
    max-width: none;
    padding: 0;
    height: auto;
    overflow: visible;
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
    .landing-owl {
      width: 108px;
    }
  }

  /* Phones: one big card per row (LandingCard lays it out beside its icon). */
  @media (max-width: 640px) {
    .app-grid {
      grid-template-columns: minmax(0, 1fr);
    }
  }
</style>

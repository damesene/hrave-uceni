<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { ResolvedPathname } from '$app/types';
  import AppHeader from '#lib/components/AppHeader.svelte';
  import PageSkeleton from '#lib/components/PageSkeleton.svelte';
  import Waves from '#lib/components/Waves.svelte';
  import { subjectDef } from '#lib/curriculum/games.js';
  import type { SubjectId } from '#lib/curriculum/types.js';
  import type { IconId } from '#lib/icons/icons.js';
  import { driftSeconds, subjectMotif } from '#lib/motif.js';

  interface Props {
    /** Sets the subject's accent colour (data-subject, global.css) for everything inside. */
    subject: SubjectId;
    gradeName: string;
    section: string;
    sectionIcon?: IconId;
    back: ResolvedPathname;
    home: boolean;
    /** The scrolling content area (on desktop only the content scrolls); the layout restores its position. */
    scroller?: HTMLElement;
    /** A page change waits for content: the skeleton shows in place of the page. */
    loading?: boolean;
    /** The subject's drifting pattern behind the content (menus); off, the plain sky (games). */
    motif?: boolean;
    /** The words an English motif is written from (every word of the grade). */
    motifWords?: readonly string[];
    /** Seeds the motif's layout (the grade): the same picture on every visit. */
    motifSeed?: string;
    /** The page; left out, only the shell (the root layout's skeleton while a subject loads). */
    children?: Snippet;
  }

  let {
    subject,
    gradeName,
    section,
    sectionIcon,
    back,
    home,
    scroller = $bindable(),
    loading = false,
    motif = true,
    motifWords = [],
    motifSeed = '',
    children,
  }: Props = $props();

  const def = $derived(subjectDef(subject));
  const uid = $props.id();
  const patternId = `${uid}-motif`;
  // Only on menus: a game page never lays it out.
  const drawn = $derived(motif ? subjectMotif(subject, motifWords, motifSeed) : null);
</script>

<div class="app" data-subject={subject}>
  {#if drawn}
    <!-- The subject's faint pattern on the sky, under everything, drifting very slowly. -->
    <svg
      class="motif"
      aria-hidden="true"
      focusable="false"
      data-testid="subject-motif"
      data-tile={drawn.tile}
      style:--motif-tile="{drawn.tile}px"
      style:--motif-drift="{driftSeconds(drawn.tile)}s"
    >
      <defs>
        <pattern
          id={patternId}
          width={drawn.tile}
          height={drawn.tile}
          patternUnits="userSpaceOnUse"
        >
          <!-- eslint-disable-next-line svelte/no-at-html-tags -- our own drawings and escaped words (motif.ts) -->
          <g class="motif-shapes">{@html drawn.svg}</g>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#{patternId})" />
    </svg>
  {/if}
  <!-- Over the motif, so it fades out under the translucent waves. -->
  <Waves over="motif" />
  <AppHeader title={def.name} icon={def.icon} {gradeName} {section} {sectionIcon} {back} {home} />
  <div class="content" bind:this={scroller} data-testid="scroll-area">
    <div class="inner">
      {#if loading}<PageSkeleton />{/if}
      <!-- The page stays mounted while the next one loads, only hidden. -->
      <div class="page" class:hidden={loading}>
        {@render children?.()}
      </div>
    </div>
  </div>
</div>

<style>
  .app {
    position: relative;
    z-index: 1;
    /*
     * The small viewport (address bar shown): 100vh is the large one on phones,
     * taller than the visible page, which then scrolls by the bar's height.
     */
    min-height: 100svh;
    display: flex;
    flex-direction: column;
    /*
     * The page change moves the content 8px down for a moment: clipped here, it
     * never makes the document taller, so no window scrollbar flashes over the
     * header (clip, not hidden: the sticky header and the blur keep working).
     */
    overflow: clip;
  }

  .content {
    width: 100%;
    flex: 1;
  }

  /*
   * Fixed to the screen behind the content (inside the shell's stacking context),
   * so cards and the header cover it; clicks go through.
   */
  /*
   * One tile larger than the screen up and left, and moved by one tile
   * (--motif-tile: 1200px, English up to 1400px) diagonally at MOTIF_SPEED, about
   * 4.4px a second (--motif-drift: 90s a 400px tile), so it loops seamlessly: a
   * smooth transform on its own layer (no repaint). Only on menus (games show the
   * plain sky, `motif` off), where the glass cards' re-blur is cheap enough.
   * Reduced motion ends the animation at once (global.css), one tile on: the
   * same picture, standing still.
   */
  .motif {
    position: fixed;
    top: calc(-1 * var(--motif-tile));
    left: calc(-1 * var(--motif-tile));
    width: calc(100% + var(--motif-tile));
    height: calc(100% + var(--motif-tile));
    z-index: -1;
    pointer-events: none;
    opacity: var(--motif-opacity);
    will-change: transform;
    animation: motifDrift var(--motif-drift) linear infinite;
  }
  @keyframes motifDrift {
    to {
      transform: translate(var(--motif-tile), var(--motif-tile));
    }
  }
  /*
   * Bold shapes (a stroke round the glyphs): behind a glass card the blur turns
   * them into soft smudges of colour instead of nothing. The stroke adds mass,
   * not darkness, so text keeps its contrast (motif.test.ts: the opacity).
   */
  .motif-shapes {
    fill: var(--subject-motif);
    stroke: var(--subject-motif);
    stroke-width: var(--motif-stroke);
    stroke-linejoin: round;
  }
  /*
   * The English words: written text, centred on their places, in the display
   * font. A thin outline only (--motif-text-stroke): the shapes' 2px stroke
   * filled the letters' holes and the words blurred into blobs.
   */
  .motif-shapes :global(text) {
    stroke-width: var(--motif-text-stroke);
    font-family: var(--font-display);
    font-weight: 700;
    text-anchor: middle;
    dominant-baseline: central;
  }

  .inner {
    max-width: 700px;
    margin: 0 auto;
    padding: 20px;
  }
  /* A phone on its side: less air above and below, the height is short. */
  @media (orientation: landscape) and (max-height: 500px) {
    .inner {
      padding-block: 10px;
    }
  }
  .page {
    display: contents;
  }
  .page.hidden {
    display: none;
  }

  /*
   * With a mouse (classic scrollbars) only the content scrolls: the scrollbar
   * starts below the header, and showing it moves nothing. The gutter is kept on
   * both sides, so the content stays centred under the title. Touch screens keep
   * page scrolling: their scrollbars float over the page and the address bar hides.
   */
  @media (hover: hover) and (pointer: fine) {
    .app {
      height: 100dvh;
      min-height: 0;
    }
    .content {
      min-height: 0;
      overflow-y: auto;
      scrollbar-gutter: stable both-edges;
    }
  }
</style>

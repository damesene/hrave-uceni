<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { ResolvedPathname } from '$app/types';
  import PageShell from '#lib/components/PageShell.svelte';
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

<!-- A subject's page: the shared frame (PageShell) in the subject's accent, with its motif. -->
<PageShell
  {subject}
  title={def.name}
  icon={def.icon}
  {gradeName}
  {section}
  {sectionIcon}
  {back}
  {home}
  {loading}
  bind:scroller
  {children}
>
  {#snippet backdrop()}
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
  {/snippet}
</PageShell>

<style>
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
   * Filled shapes and words with one thin outline (--motif-stroke, the same for
   * every subject): behind a glass card the blur turns them into soft smudges.
   * Text keeps its contrast (motif.test.ts: the opacity).
   */
  .motif-shapes {
    fill: var(--subject-motif);
    stroke: var(--subject-motif);
    stroke-width: var(--motif-stroke);
    stroke-linejoin: round;
  }
  /* The English words: written text, centred on their places, in the display font. */
  .motif-shapes :global(text) {
    font-family: var(--font-display);
    font-weight: 700;
    text-anchor: middle;
    dominant-baseline: central;
  }
</style>

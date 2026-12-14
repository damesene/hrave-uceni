<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { ResolvedPathname } from '$app/types';
  import AppHeader from '#lib/components/AppHeader.svelte';
  import PageSkeleton from '#lib/components/PageSkeleton.svelte';
  import Waves from '#lib/components/Waves.svelte';
  import type { IconId } from '#lib/icons/icons.js';

  /**
   * The frame of every page with the sticky header: a subject's pages (through
   * SubjectShell, which adds its accent and motif) and the pages outside
   * subjects ("Můj pokrok" and its pages, the login, the grade picker, the 404;
   * the neutral violet accent). The header, the waves, the content area that
   * alone scrolls with a mouse, and the skeleton while the next page loads.
   */
  interface Props {
    /** The subject's accent for everything inside (data-subject, global.css); none: the neutral accent. */
    subject?: string;
    /** The header's title: a subject's name ("hravě" follows) or a page's. */
    title: string;
    icon?: IconId;
    emoji?: string;
    hrave?: boolean;
    gradeName: string;
    section: string;
    sectionIcon?: IconId;
    back: ResolvedPathname | null;
    home: boolean;
    /** The account's acorns in the header (nest, garden, feeder, watering). */
    balance?: number | null;
    /** The page lays out its own width and padding (wider than a subject's 700px). */
    wide?: boolean;
    /** The scrolling content area (on desktop only the content scrolls); the layout restores its position. */
    scroller?: HTMLElement;
    /** A page change waits for content: the skeleton shows in place of the page. */
    loading?: boolean;
    /** Behind everything, under the waves (a subject's motif). */
    backdrop?: Snippet;
    /** The page; left out, only the shell (the root layout's skeleton while a subject loads). */
    children?: Snippet;
  }

  let {
    subject,
    scroller = $bindable(),
    loading = false,
    wide = false,
    backdrop,
    children,
    ...header
  }: Props = $props();
</script>

<div class="app" data-subject={subject}>
  {@render backdrop?.()}
  <!-- Over the backdrop, so a motif fades out under the translucent waves. -->
  <Waves over="motif" />
  <AppHeader {...header} />
  <div class="content" bind:this={scroller} data-testid="scroll-area">
    <div class="inner" class:wide>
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
  .inner.wide {
    max-width: none;
    padding: 0;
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

  /* Printed (the parent view's list): the whole content, not the scroll area's window. */
  @media print {
    .app {
      height: auto;
      overflow: visible;
    }
    .content {
      overflow: visible;
    }
  }
</style>

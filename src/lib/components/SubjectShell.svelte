<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { ResolvedPathname } from '$app/types';
  import AppHeader from '#lib/components/AppHeader.svelte';

  interface Props {
    title: string;
    subtitle?: string;
    back: ResolvedPathname;
    home: boolean;
    /** The scrolling content area (on desktop only the content scrolls); the layout restores its position. */
    scroller?: HTMLElement;
    children: Snippet;
  }

  let { title, subtitle, back, home, scroller = $bindable(), children }: Props = $props();
</script>

<div class="app">
  <AppHeader {title} {subtitle} {back} {home} />
  <div class="content" bind:this={scroller} data-testid="scroll-area">
    <div class="inner">
      {@render children()}
    </div>
  </div>
</div>

<style>
  .app {
    position: relative;
    z-index: 1;
    min-height: 100vh;
    display: flex;
    flex-direction: column;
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

  /*
   * With a mouse (classic scrollbars) only the content scrolls: the scrollbar
   * starts below the header, and showing it moves nothing. The gutter is kept on
   * both sides, so the content stays centred under the title. Touch screens keep
   * page scrolling: their scrollbars float over the page and the address bar hides.
   */
  @media (hover: hover) and (pointer: fine) {
    .app {
      height: 100vh;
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

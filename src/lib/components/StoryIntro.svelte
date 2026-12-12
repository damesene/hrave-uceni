<script lang="ts">
  import type { ResolvedPathname } from '$app/types';
  import type { Snippet } from 'svelte';
  import type { IconId } from '#lib/icons/icons.js';
  import Icon from './Icon.svelte';
  import ReadAloud from './ReadAloud.svelte';

  /**
   * The intro of a story game (Cauldron, Train, Příklady): a neutral card with
   * the game's icon, the story and one primary "start" button in the subject accent.
   */
  interface Props {
    /** The game's icon (the same as on its menu card). */
    icon: IconId;
    /** Where "start" leads (built by the route page). */
    href: ResolvedPathname;
    /** The start button's text. */
    start: string;
    /** The story. */
    children: Snippet;
    /** The story as text: given, a tap reads it aloud (🔊). */
    read?: string;
  }

  let { icon, href, start, children, read }: Props = $props();
</script>

<section class="intro">
  <div class="story">
    <span class="character"><Icon id={icon} size={72} /></span>
    {#if read}
      <ReadAloud text={read} testid="story-read">
        <span class="story-text">{@render children()}</span>
      </ReadAloud>
    {:else}
      <p>{@render children()}</p>
    {/if}
  </div>
  <a class="btn btn-primary btn-lg btn-block" data-testid="menu-play" {href}>{start}</a>
</section>

<style>
  .intro {
    width: 100%;
    display: flex;
    flex-direction: column;
    gap: 18px;
    padding: 20px;
    background: var(--glass-fill);
    backdrop-filter: var(--glass-blur);
    border: 1px solid var(--glass-border);
    border-radius: var(--radius-lg);
    box-shadow: var(--glass-shadow);
  }

  .story {
    display: flex;
    align-items: center;
    gap: 16px;
  }

  .character {
    display: flex;
    flex-shrink: 0;
  }

  p,
  .story-text {
    display: block;
    font-size: var(--fs-md);
    font-weight: 600;
    line-height: 1.5;
    color: var(--text);
  }

  @media (max-width: 420px) {
    .intro {
      padding: 16px;
    }
    .story {
      align-items: flex-start;
      gap: 12px;
    }
    .character {
      --icon-size: 56px;
    }
  }
</style>

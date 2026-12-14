<script lang="ts">
  import AlbumStickers from './AlbumStickers.svelte';
  import Icon from './Icon.svelte';
  import type { Word } from '#lib/content/types.js';
  import type { IconId } from '#lib/icons/icons.js';
  import { albumLegend, type AlbumPage } from '#lib/progress/album.js';
  import { stickerCount } from '#lib/state/album.js';

  /**
   * One sheet of stickers on glass: its icon or emoji, its title, how many
   * are reached ("8 z 10"; none: "10 nálepek", never "0 z"), the stickers
   * and the legend of its kind. An album page, and each section of the
   * friends' book.
   */
  interface Props {
    page: AlbumPage;
    /** The English words by id: their stickers read the word. */
    words?: ReadonlyMap<string, Word>;
    testid?: string;
  }

  let { page, words, testid = 'album-page' }: Props = $props();
</script>

<section class="sheet glass" data-subject={page.subject} data-testid={testid} data-page={page.id}>
  <header>
    {#if page.icon}
      <Icon id={page.icon as IconId} size={48} />
    {:else}
      <span class="emoji" aria-hidden="true">{page.emoji}</span>
    {/if}
    <div>
      <h2>{page.title}</h2>
      <p data-testid="{testid}-count">
        {page.earned > 0 ? `${page.earned} z ${page.total}` : stickerCount(page.total)}
      </p>
    </div>
  </header>
  <AlbumStickers
    stickers={page.stickers}
    words={page.subject === 'english' ? words : undefined}
    legend={albumLegend(page)}
  />
</section>

<style>
  .sheet {
    border-radius: var(--radius-lg);
    padding: 14px 14px 16px;
    color: var(--text);
  }

  header {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 12px;
    margin-bottom: 16px;
  }

  .emoji {
    display: grid;
    place-items: center;
    width: 48px;
    height: 48px;
    flex-shrink: 0;
    border-radius: 50%;
    background: var(--subject-icon-bg);
    box-shadow: inset 0 0 0 2px var(--icon-rim);
    font-size: 1.6rem;
    line-height: 1;
  }

  h2 {
    font-family: var(--font-display);
    font-size: var(--fs-xl);
    line-height: 1.2;
  }

  header p {
    font-size: var(--fs-sm);
    font-weight: 700;
    color: var(--subject-ink);
  }
</style>

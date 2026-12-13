<script lang="ts">
  import type { PageProps } from './$types';
  import AlbumStickers from '#lib/components/AlbumStickers.svelte';
  import Icon from '#lib/components/Icon.svelte';
  import LandingScene from '#lib/components/LandingScene.svelte';
  import OwlGuide from '#lib/components/OwlGuide.svelte';
  import { dressedOwl } from '#lib/state/owl-outfit.js';
  import type { Word } from '#lib/content/types.js';
  import type { IconId } from '#lib/icons/icons.js';
  import { routes } from '#lib/routes.js';
  import { nestAlbumPages } from '#lib/nest/album.js';
  import { gradeAlbum, stickerCount } from '#lib/state/album.js';
  import { feederShown, wishesShown } from '#lib/state/garden.js';
  import { account } from '#lib/state/account.svelte.js';

  /**
   * One album page (accounts plan, A14, F5): its stickers, how many are
   * reached, and a calm legend. English stickers read their word on tap.
   */
  let { data }: PageProps = $props();

  const page = $derived(
    gradeAlbum(data.grade, data.categories)?.find((p) => p.id === data.pageId) ??
      nestAlbum().find((p) => p.id === data.pageId),
  );

  /** The nest's pages (F6b): visitors, wishes and sets, from the wallet. */
  function nestAlbum() {
    return nestAlbumPages(feederShown(), wishesShown(), account.wallet?.nest.owned ?? []);
  }
  const words = $derived(
    new Map<string, Word>(data.categories.flatMap((c) => c.words.map((w) => [w.id, w]))),
  );
</script>

<svelte:head>
  <title>Hravé učení: {page?.title ?? 'moje album'}</title>
</svelte:head>

<LandingScene>
  {#snippet owl()}
    <div class="owl"><OwlGuide subject={page?.subject} worn={dressedOwl()} /></div>
  {/snippet}
  {#snippet top()}
    <a
      class="btn btn-secondary btn-sm back"
      href={routes.album(data.grade)}
      data-testid="album-page-back"
    >
      ⬅ Album
    </a>
  {/snippet}
  {#if page}
    <section
      class="page glass"
      data-subject={page.subject}
      data-testid="album-page"
      data-page={page.id}
    >
      <header>
        {#if page.icon}
          <Icon id={page.icon as IconId} size={48} />
        {:else}
          <span class="emoji" aria-hidden="true">{page.emoji}</span>
        {/if}
        <div>
          <h2>{page.title}</h2>
          <p data-testid="album-page-count">
            {page.earned > 0 ? `${page.earned} z ${page.total}` : stickerCount(page.total)}
          </p>
        </div>
      </header>
      <AlbumStickers
        stickers={page.stickers}
        words={page.subject === 'english' ? words : undefined}
      />
    </section>
  {/if}
</LandingScene>

<style>
  .back {
    margin-top: 8px;
  }

  .owl {
    width: 120px;
  }

  .page {
    grid-column: 1 / -1;
    justify-self: center;
    width: 100%;
    max-width: 640px;
    margin-top: 12px;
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

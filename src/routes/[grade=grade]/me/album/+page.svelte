<script lang="ts">
  import type { PageProps } from './$types';
  import Icon from '#lib/components/Icon.svelte';
  import LandingScene from '#lib/components/LandingScene.svelte';
  import MenuCard from '#lib/components/MenuCard.svelte';
  import OwlGuide from '#lib/components/OwlGuide.svelte';
  import { dressedOwl } from '#lib/state/owl-outfit.js';
  import { gradeSubjects } from '#lib/curriculum/index.js';
  import type { IconId } from '#lib/icons/icons.js';
  import { albumSummary } from '#lib/progress/album.js';
  import { routes } from '#lib/routes.js';
  import { nestAlbumPages } from '#lib/nest/album.js';
  import { gradeAlbum, stickerCount } from '#lib/state/album.js';
  import { feederShown, wishesShown } from '#lib/state/garden.js';
  import { account } from '#lib/state/account.svelte.js';

  /**
   * "Moje album" (accounts plan, A14, F5): the pages, per subject, each with
   * its stickers reached ("8 z 10"). From the progress shown: no request.
   */
  let { data }: PageProps = $props();

  const album = $derived(gradeAlbum(data.grade, data.categories) ?? []);
  const summary = $derived(albumSummary(album));
  /** The nest's pages (F6b): forest visitors, wishes and sets, from the wallet. */
  const nest = $derived(
    nestAlbumPages(feederShown(), wishesShown(), account.wallet?.nest.owned ?? []),
  );
  const subjects = $derived(
    gradeSubjects(data.grade)
      .map((s) => ({ ...s, pages: album.filter((p) => p.subject === s.id) }))
      .filter((s) => s.pages.length > 0),
  );
</script>

<svelte:head>
  <title>Hravé učení: moje album</title>
</svelte:head>

<LandingScene>
  {#snippet owl()}
    <div class="owl"><OwlGuide worn={dressedOwl()} /></div>
  {/snippet}
  {#snippet top()}
    <a class="btn btn-secondary btn-sm back" href={routes.me(data.grade)} data-testid="album-back">
      ⬅ Můj pokrok
    </a>
  {/snippet}
  <div class="album" data-testid="album">
    <header class="head glass">
      <h2>📒 Moje album</h2>
      <p data-testid="album-summary">
        {#if summary.earned > 0}
          {stickerCount(summary.earned)}{#if summary.brave > 0}, {summary.brave}&nbsp;🦁{/if}
        {:else}
          Za všechno, co umíš, tu dostaneš nálepku&nbsp;🌱
        {/if}
      </p>
    </header>

    {#each subjects as subject (subject.id)}
      <section class="subject" data-subject={subject.id} data-testid="album-{subject.id}">
        <h3><Icon id={subject.icon} size={34} />{subject.name}</h3>
        <div class="menu-grid">
          {#each subject.pages as page (page.id)}
            <MenuCard
              href={routes.albumPage(data.grade, page.id)}
              name={page.title}
              icon={page.icon as IconId | undefined}
              emoji={page.emoji}
              description={page.earned > 0
                ? `${page.earned} z ${page.total}`
                : stickerCount(page.total)}
              testid="album-page-{page.id}"
            />
          {/each}
        </div>
      </section>
    {/each}

    <section class="subject" data-subject="world" data-testid="album-nest">
      <h3>🦉 U hnízda</h3>
      <div class="menu-grid">
        {#each nest as page (page.id)}
          <MenuCard
            href={routes.albumPage(data.grade, page.id)}
            name={page.title}
            emoji={page.emoji}
            description={page.earned > 0
              ? `${page.earned} z ${page.total}`
              : stickerCount(page.total)}
            testid="album-page-{page.id}"
          />
        {/each}
      </div>
    </section>
  </div>
</LandingScene>

<style>
  .back {
    margin-top: 8px;
  }

  .owl {
    width: 120px;
  }

  .album {
    grid-column: 1 / -1;
    justify-self: center;
    width: 100%;
    max-width: 640px;
    margin-top: 12px;
    display: flex;
    flex-direction: column;
    gap: 16px;
    color: var(--text);
  }

  .head {
    border-radius: var(--radius-lg);
    padding: 10px 14px;
    text-align: center;
  }

  h2 {
    font-family: var(--font-display);
    font-size: var(--fs-xl);
    line-height: 1.2;
  }

  .head p {
    font-size: var(--fs-sm);
    font-weight: 700;
    color: var(--text-light);
  }

  .subject {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  h3 {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    font-family: var(--font-display);
    font-size: var(--fs-lg);
    line-height: 1.2;
  }
</style>

<script lang="ts">
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import type { PageProps } from './$types';
  import LandingScene from '#lib/components/LandingScene.svelte';
  import MenuCard from '#lib/components/MenuCard.svelte';
  import OwlGuide from '#lib/components/OwlGuide.svelte';
  import Tabs from '#lib/components/Tabs.svelte';
  import { dressedOwl } from '#lib/state/owl-outfit.js';
  import { gradeSubjects } from '#lib/curriculum/index.js';
  import type { SubjectId } from '#lib/curriculum/types.js';
  import type { IconId } from '#lib/icons/icons.js';
  import { albumSummary } from '#lib/progress/album.js';
  import { lastSubject } from '#lib/progress/summary.js';
  import { routes } from '#lib/routes.js';
  import { gradeAlbum, stickerCount } from '#lib/state/album.js';
  import { gradeProgress } from '#lib/state/shown-progress.js';

  /**
   * "Moje album" (accounts plan, A14, F5): learning only, one subject at a
   * time. A tab per subject of the grade; its pages, each with its stickers
   * reached ("8 z 10"). The tab is in the URL (`?subject=math`, so back from
   * a page returns to it), else the subject played last, else the grade's
   * first. From the progress shown: no request.
   */
  let { data }: PageProps = $props();

  const album = $derived(gradeAlbum(data.grade, data.categories) ?? []);
  const summary = $derived(albumSummary(album));
  const subjects = $derived(
    gradeSubjects(data.grade)
      .map((s) => ({ ...s, subject: s.id, pages: album.filter((p) => p.subject === s.id) }))
      .filter((s) => s.pages.length > 0),
  );
  const selected = $derived.by(() => {
    const progress = gradeProgress(data.grade);
    const last = progress && lastSubject(progress);
    // A tab chosen here is a shallow navigation: its URL is the shallow one.
    const asked = (page.shallow?.url ?? page.url).searchParams.get('subject');
    return (
      subjects.find((s) => s.id === asked) ?? subjects.find((s) => s.id === last) ?? subjects[0]
    );
  });

  /** The tab into the URL, in place (no new history entry, no load, the scroll kept). */
  function select(id: SubjectId) {
    void goto(routes.album(data.grade, id), { shallow: true, replace: true });
  }
</script>

<svelte:head>
  <title>Hravé učení: moje album</title>
</svelte:head>

<LandingScene framed>
  {#snippet owl()}
    <div class="owl"><OwlGuide worn={dressedOwl()} /></div>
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

    {#if selected}
      <Tabs
        tabs={subjects}
        selected={selected.id}
        onselect={select}
        label="Předměty"
        prefix="album"
        panel="album-pages"
      />
      <div
        id="album-pages"
        class="subject"
        role="tabpanel"
        aria-labelledby="album-tab-{selected.id}"
        tabindex="0"
        data-subject={selected.id}
        data-testid="album-{selected.id}"
      >
        <div class="menu-grid">
          {#each selected.pages as albumPage (albumPage.id)}
            <MenuCard
              href={routes.albumPage(data.grade, albumPage.id)}
              name={albumPage.title}
              icon={albumPage.icon as IconId | undefined}
              emoji={albumPage.emoji}
              description={albumPage.earned > 0
                ? `${albumPage.earned} z ${albumPage.total}`
                : stickerCount(albumPage.total)}
              testid="album-page-{albumPage.id}"
            />
          {/each}
        </div>
      </div>
    {/if}
  </div>
</LandingScene>

<style>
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
</style>

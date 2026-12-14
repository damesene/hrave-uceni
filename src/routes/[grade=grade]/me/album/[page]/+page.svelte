<script lang="ts">
  import type { PageProps } from './$types';
  import AlbumSheet from '#lib/components/AlbumSheet.svelte';
  import LandingScene from '#lib/components/LandingScene.svelte';
  import OwlGuide from '#lib/components/OwlGuide.svelte';
  import { dressedOwl } from '#lib/state/owl-outfit.js';
  import type { Word } from '#lib/content/types.js';
  import { gradeAlbum } from '#lib/state/album.js';

  /**
   * One album page (accounts plan, A14, F5): its stickers, how many are
   * reached, and a calm legend. English stickers read their word on tap.
   */
  let { data }: PageProps = $props();

  const page = $derived(gradeAlbum(data.grade, data.categories)?.find((p) => p.id === data.pageId));
  const words = $derived(
    new Map<string, Word>(data.categories.flatMap((c) => c.words.map((w) => [w.id, w]))),
  );
</script>

<svelte:head>
  <title>Hravé učení: {page?.title ?? 'moje album'}</title>
</svelte:head>

<LandingScene framed>
  {#snippet owl()}
    <div class="owl"><OwlGuide subject={page?.subject} worn={dressedOwl()} /></div>
  {/snippet}
  {#if page}
    <div class="page">
      <AlbumSheet {page} {words} />
    </div>
  {/if}
</LandingScene>

<style>
  .owl {
    width: 120px;
  }

  .page {
    grid-column: 1 / -1;
    justify-self: center;
    width: 100%;
    max-width: 640px;
    margin-top: 12px;
  }
</style>

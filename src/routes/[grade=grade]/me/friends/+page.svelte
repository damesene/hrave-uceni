<script lang="ts">
  import AlbumSheet from '#lib/components/AlbumSheet.svelte';
  import LandingScene from '#lib/components/LandingScene.svelte';
  import OwlGuide from '#lib/components/OwlGuide.svelte';
  import { friendsBook } from '#lib/nest/friends-book.js';
  import { account } from '#lib/state/account.svelte.js';
  import { animalsShown, wishesShown } from '#lib/state/garden.js';
  import { dressedOwl } from '#lib/state/owl-outfit.js';

  /**
   * "Kamarádi" (F6b), the friends' book by the owl's tree in her world: the
   * animals (not yet, visiting, a friend), then the gifts and the sets, each
   * a sheet of stickers with its own legend. From the shown wallet: no request.
   */
  const book = $derived(
    friendsBook(animalsShown(), wishesShown(), account.wallet?.nest.owned ?? []),
  );
</script>

<svelte:head>
  <title>Hravé učení: kamarádi</title>
</svelte:head>

<LandingScene framed>
  {#snippet owl()}
    <div class="owl"><OwlGuide worn={dressedOwl()} /></div>
  {/snippet}
  <div class="book" data-testid="friends">
    {#each book as section (section.id)}
      <AlbumSheet page={section} testid="friends-{section.id}" />
    {/each}
  </div>
</LandingScene>

<style>
  .owl {
    width: 120px;
  }

  .book {
    grid-column: 1 / -1;
    justify-self: center;
    width: 100%;
    max-width: 640px;
    margin-top: 12px;
    display: flex;
    flex-direction: column;
    gap: 16px;
  }
</style>

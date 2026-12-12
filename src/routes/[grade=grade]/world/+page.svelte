<script lang="ts">
  import type { PageProps } from './$types';
  import { describe } from '#lib/curriculum/games.js';
  import { gradeGames } from '#lib/curriculum/index.js';
  import MenuCard from '#lib/components/MenuCard.svelte';
  import OwlGuide from '#lib/components/OwlGuide.svelte';
  import { routes } from '#lib/routes.js';

  let { data }: PageProps = $props();
</script>

<OwlGuide subject="world" menu />
<div class="menu-grid">
  {#each gradeGames(data.grade, 'world') as game (game.slug)}
    <MenuCard
      href={routes.world.section(data.grade, game.slug)}
      name={game.name}
      icon={game.icon}
      description={describe(game, 'cs')}
      testid="menu-{game.slug}"
    />
  {/each}
</div>

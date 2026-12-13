<script lang="ts">
  import type { PageProps } from './$types';
  import { describe } from '#lib/curriculum/games.js';
  import { gradeGames, gradeVariants } from '#lib/curriculum/index.js';
  import MenuCard from '#lib/components/MenuCard.svelte';
  import OwlGuide from '#lib/components/OwlGuide.svelte';
  import { dressedOwl } from '#lib/state/owl-outfit.js';
  import { routes } from '#lib/routes.js';
  import { cardStars } from '#lib/state/shown-progress.js';

  let { data }: PageProps = $props();
</script>

<OwlGuide subject="math" menu worn={dressedOwl()} />
<div class="menu-grid">
  {#each gradeGames(data.grade, 'math') as game (game.slug)}
    <MenuCard
      href={routes.math.section(data.grade, game.slug)}
      name={game.name}
      icon={game.icon}
      description={describe(game, 'cs')}
      testid="menu-{game.slug}"
      stars={cardStars(
        data.grade,
        `math:${game.slug}`,
        game.variants && gradeVariants(data.grade, 'math', game.slug),
      )}
    />
  {/each}
</div>

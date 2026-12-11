<script lang="ts">
  import { describe, MATH_GAME_DEFS } from '#lib/curriculum/games.js';
  import MenuCard from '#lib/components/MenuCard.svelte';
  import { GRADE, routes } from '#lib/routes.js';
</script>

<div class="menu-grid">
  {#each MATH_GAME_DEFS as game (game.slug)}
    <MenuCard
      href={routes.math.section(GRADE, game.slug)}
      name={game.name}
      icon={game.icon}
      description={describe(game, 'cs')}
      iconColor={game.iconColor}
      wide={game.wide}
      testid="menu-{game.slug}"
    />
  {/each}
</div>

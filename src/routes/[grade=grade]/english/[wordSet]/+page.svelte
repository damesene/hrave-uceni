<script lang="ts">
  import GameMenu from '#lib/components/GameMenu.svelte';
  import { gradeGames } from '#lib/curriculum/index.js';
  import { CUSTOM_WORD_SET, routes } from '#lib/routes.js';
  import { subjectSettings } from '#lib/state/settings.svelte.js';
  import { cardStars } from '#lib/state/shown-progress.js';
  import type { PageProps } from './$types';

  let { data }: PageProps = $props();
</script>

<!-- The custom selection changes, so a best result there means nothing: no stars (still recorded). -->
<GameMenu
  settings={subjectSettings(data.grade, 'english')}
  games={gradeGames(data.grade, 'english')}
  links={routes.english.gameLinks(data.grade, data.wordSetId)}
  words={data.words}
  stars={data.wordSetId === CUSTOM_WORD_SET
    ? undefined
    : (slug) => cardStars(data.grade, `english:${slug}`, [data.wordSetId])}
/>

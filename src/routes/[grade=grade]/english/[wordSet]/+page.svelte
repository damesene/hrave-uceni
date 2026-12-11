<script lang="ts">
  import GameMenu from '#lib/components/GameMenu.svelte';
  import { gradeGames } from '#lib/curriculum/index.js';
  import { routes } from '#lib/routes.js';
  import { subjectSettings } from '#lib/state/settings.svelte.js';
  import type { PageProps } from './$types';

  let { data }: PageProps = $props();
</script>

<GameMenu
  settings={subjectSettings(data.grade, 'english')}
  games={gradeGames(data.grade, 'english')}
  links={routes.english.gameLinks(data.grade, data.wordSetId)}
  words={data.words}
/>

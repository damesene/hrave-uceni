<script lang="ts">
  import GameMenu from '#lib/components/GameMenu.svelte';
  import { GRADE, routes } from '#lib/routes.js';
  import type { PageProps } from './$types';

  let { data }: PageProps = $props();
</script>

<GameMenu links={routes.english.gameLinks(GRADE, data.wordSetId)} words={data.words} />

<script lang="ts">
  import { routes } from '#lib/routes.js';
  import { goto } from '$app/navigation';
  import TrainGame from '#lib/components/TrainGame.svelte';
  import { subjectSettings } from '#lib/state/settings.svelte.js';

  import type { PageProps } from './$types';

  let { data }: PageProps = $props();
  const settings = $derived(subjectSettings(data.grade, 'math'));
</script>

<TrainGame
  minNum={settings.get('train-min')}
  maxNum={settings.get('train-max')}
  count={settings.get('train-count')}
  incidents={data.incidents}
  onexit={() => goto(routes.math.section(data.grade, 'train'))}
/>

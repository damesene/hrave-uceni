<script lang="ts">
  import { routes } from '#lib/routes.js';
  import { goto } from '$app/navigation';
  import CauldronGame from '#lib/components/CauldronGame.svelte';
  import { subjectSettings } from '#lib/state/settings.svelte.js';

  import type { PageProps } from './$types';

  let { data }: PageProps = $props();
  const settings = $derived(subjectSettings(data.grade, 'math'));
</script>

<CauldronGame
  maxNum={settings.get('cauldron-max')}
  count={settings.get('cauldron-count')}
  ingFilter={settings.get('cauldron-ings')}
  content={data.content}
  onexit={() => goto(routes.math.section(data.grade, 'cauldron'))}
/>

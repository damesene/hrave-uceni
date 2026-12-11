<script lang="ts">
  import { routes } from '#lib/routes.js';
  import { goto } from '$app/navigation';
  import ProblemsGame from '#lib/components/ProblemsGame.svelte';
  import { subjectSettings } from '#lib/state/settings.svelte.js';

  import type { PageProps } from './$types';

  let { data }: PageProps = $props();
  const settings = $derived(subjectSettings(data.grade, 'math'));
</script>

<ProblemsGame
  range={{
    min: settings.get('problems-min'),
    max: settings.get('problems-max'),
    resultMax: settings.get('problems-result-max'),
    ops: settings.get('problems-ops'),
  }}
  count={settings.get('problems-count')}
  onexit={() => goto(routes.math.section(data.grade, 'problems'))}
/>

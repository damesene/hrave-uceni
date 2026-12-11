<script lang="ts">
  import { goto } from '$app/navigation';
  import type { PageProps } from './$types';
  import { routes } from '#lib/routes.js';
  import { subjectSettings } from '#lib/state/settings.svelte.js';
  import MathLearnGame from '#lib/components/MathLearnGame.svelte';

  // The arithmeticKind matcher lets only addition and subtraction through.
  let { data, params }: PageProps = $props();
  const settings = $derived(subjectSettings(data.grade, 'math'));
  const kind = $derived(params.type);
</script>

{#key kind}
  <MathLearnGame
    {kind}
    maxNum={settings.get('learn-max')}
    count={settings.get('learn-count')}
    onexit={() => goto(routes.math.section(data.grade, 'learn'))}
  />
{/key}

<script lang="ts">
  import { goto } from '$app/navigation';
  import type { PageProps } from './$types';
  import { GRADE, routes } from '#lib/routes.js';
  import { subjectSettings } from '#lib/state/settings.svelte.js';
  import MathLearnGame from '#lib/components/MathLearnGame.svelte';

  const settings = subjectSettings('math');
  // The arithmeticKind matcher lets only addition and subtraction through.
  let { params }: PageProps = $props();
  const kind = $derived(params.type);
</script>

{#key kind}
  <MathLearnGame
    {kind}
    maxNum={settings.get('learn-max')}
    count={settings.get('learn-count')}
    onexit={() => goto(routes.math.section(GRADE, 'learn'))}
  />
{/key}

<script lang="ts">
  import { goto } from '$app/navigation';
  import type { PageProps } from './$types';
  import { GRADE, routes } from '#lib/routes.js';
  import { subjectSettings } from '#lib/state/settings.svelte.js';
  import Pyramid from '#lib/components/Pyramid.svelte';

  const settings = subjectSettings('math');
  // The pyramidKind matcher lets only addition, subtraction and mixed through.
  let { params }: PageProps = $props();
  const kind = $derived(params.type);
</script>

{#key kind}
  <Pyramid
    {kind}
    maxNum={settings.get('pyramid-max')}
    difficulty={settings.get('pyramid-difficulty')}
    noDuplicates={settings.get('pyramid-no-duplicates')}
    onexit={() => goto(routes.math.section(GRADE, 'pyramids'))}
  />
{/key}

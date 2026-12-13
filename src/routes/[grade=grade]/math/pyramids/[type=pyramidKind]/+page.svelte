<script lang="ts">
  import { goto } from '$app/navigation';
  import type { PageProps } from './$types';
  import { routes } from '#lib/routes.js';
  import { subjectSettings } from '#lib/state/settings.svelte.js';
  import Pyramid from '#lib/components/Pyramid.svelte';

  // The pyramidKind matcher lets only addition, subtraction and mixed through.
  let { data, params }: PageProps = $props();
  const settings = $derived(subjectSettings(data.grade, 'math'));
  const kind = $derived(params.type);
</script>

{#key kind}
  <Pyramid
    {kind}
    maxNum={settings.get('pyramid-max')}
    difficulty={settings.get('pyramid-difficulty')}
    noDuplicates={settings.get('pyramid-no-duplicates')}
    count={settings.get('pyramid-count')}
    onexit={() => goto(routes.math.section(data.grade, 'pyramids'))}
  />
{/key}

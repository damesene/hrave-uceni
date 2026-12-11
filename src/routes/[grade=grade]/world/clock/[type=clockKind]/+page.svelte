<script lang="ts">
  import { goto } from '$app/navigation';
  import type { PageProps } from './$types';
  import { routes } from '#lib/routes.js';
  import { subjectSettings } from '#lib/state/settings.svelte.js';
  import ClockGame from '#lib/components/ClockGame.svelte';

  // The clockKind matcher lets only digital and analog through.
  let { data, params }: PageProps = $props();
  const settings = $derived(subjectSettings(data.grade, 'world'));
  const kind = $derived(params.type);
</script>

{#key kind}
  <ClockGame
    {kind}
    direction={settings.get('clock-direction')}
    precision={settings.get('clock-precision')}
    count={settings.get('clock-count')}
    follows={settings.get('clock-hour-follows')}
    wording={settings.get('clock-wording')}
    onexit={() => goto(routes.world.section(data.grade, 'clock'))}
  />
{/key}

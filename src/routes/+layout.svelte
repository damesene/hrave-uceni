<script lang="ts">
  import '#lib/styles/global.css';
  import Waves from '#lib/components/Waves.svelte';
  import Settings from '#lib/components/Settings.svelte';
  import { theme } from '#lib/state/theme.svelte.js';
  import type { Snippet } from 'svelte';

  let { children }: { children: Snippet } = $props();

  $effect(() => {
    const tod = theme.timeOfDay;
    document.body.classList.remove('morning', 'afternoon', 'evening', 'night');
    document.body.classList.add(tod);
  });
</script>

{@render children()}
<Waves />
<Settings />

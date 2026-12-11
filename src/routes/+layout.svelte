<script lang="ts">
  import '#lib/styles/global.css';
  import Waves from '#lib/components/Waves.svelte';
  import Settings from '#lib/components/Settings.svelte';
  import { timeOfDay } from '#lib/stores/timeOfDay.js';
  import type { Snippet } from 'svelte';
  import { onMount } from 'svelte';

  let { children }: { children: Snippet } = $props();

  onMount(() => {
    const unsub = timeOfDay.subscribe((tod) => {
      document.body.classList.remove('morning', 'afternoon', 'evening', 'night');
      document.body.classList.add(tod);
    });
    return unsub;
  });
</script>

{@render children()}
<Waves />
<Settings />

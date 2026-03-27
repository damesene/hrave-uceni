<script lang="ts">
  import '$lib/styles/global.css';
  import Waves from '$lib/components/Waves.svelte';
  import { timeOfDay } from '$lib/stores/timeOfDay';
  import type { Snippet } from 'svelte';
  import { onMount } from 'svelte';

  let { children }: { children: Snippet } = $props();

  onMount(() => {
    // Apply time-of-day class to body so it works across all pages
    const unsub = timeOfDay.subscribe((tod) => {
      document.body.classList.remove('morning', 'afternoon', 'evening', 'night');
      document.body.classList.add(tod);
    });
    return unsub;
  });
</script>

{@render children()}
<Waves />

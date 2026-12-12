<svelte:options namespace="svg" />

<script lang="ts">
  import { OWL_HELLO } from '#lib/icons/glyphs.js';
</script>

<!-- English (slot bubble): a speech bubble saying "Hello!". -->
<path d="M-24 16L-36 34L-8 18Z" fill="#fff" />
<rect x="-48" y="-22" width="96" height="44" rx="18" fill="#fff" />
<path d={OWL_HELLO} fill="#1d4ed8" />

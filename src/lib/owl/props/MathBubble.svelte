<svelte:options namespace="svg" />

<script lang="ts">
  import { OWL_MATH } from '#lib/icons/glyphs.js';
</script>

<!-- Math (slot bubble): a speech bubble saying "1+2". -->
<rect x="-25" y="-13" width="68" height="40" rx="16" fill="#fff" />
<path d="M-10 23L-19 38L3 25Z" fill="#fff" />
<path d={OWL_MATH} fill="#c2410c" />

<svelte:options namespace="svg" />

<script lang="ts">
  import { sparkle } from '#lib/icons/icons.js';

  const SPARKS = sparkle(-88, -14, 7, '#93c5fd') + sparkle(88, -18, 7, '#93c5fd');
</script>

<!-- Silver (slot around): two soft sparkles. -->
<!-- eslint-disable-next-line svelte/no-at-html-tags -- static sparkle paths (icons.ts) -->
{@html SPARKS}
<circle cx="-72" cy="-50" r="2.4" fill="#bfdbfe" />
<circle cx="74" cy="-52" r="2.4" fill="#bfdbfe" />

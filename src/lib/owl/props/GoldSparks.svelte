<svelte:options namespace="svg" />

<script lang="ts">
  import { sparkle } from '#lib/icons/icons.js';

  const SPARKS =
    sparkle(-82, -46, 11, '#fbbf24') +
    sparkle(84, -58, 9, '#fbbf24') +
    sparkle(96, 8, 6, '#fcd34d') +
    sparkle(-96, 14, 6, '#fcd34d');
</script>

<!-- Gold (slot around): sparkles all round. -->
<!-- eslint-disable-next-line svelte/no-at-html-tags -- static sparkle paths (icons.ts) -->
{@html SPARKS}
<circle cx="-60" cy="-80" r="3" fill="#fde68a" />
<circle cx="60" cy="-90" r="2.5" fill="#fde68a" />

<script lang="ts">
  import AcornAmount from '#lib/components/AcornAmount.svelte';
  import type { AcornText } from '#lib/acorns.js';

  /** A text with acorn amounts (`AcornText` from `#lib/acorns.js`), each drawn by `AcornAmount`. */
  interface Props {
    text: AcornText;
  }

  let { text }: Props = $props();
</script>

{#each text as part, i (i)}{#if typeof part === 'string'}{part}{:else}<AcornAmount
      n={part.acorns}
      sign={part.sign}
    />{/if}{/each}

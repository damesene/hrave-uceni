<script lang="ts">
  import Acorn from '#lib/components/Acorn.svelte';
  import { ACORN_FORMS } from '#lib/acorns.js';
  import { pluralForm } from '#lib/czech.js';

  /**
   * An amount of acorns: the number and the drawn acorn ("+2" and the picture),
   * read and found as words ("+2 žaludy", Czech plural): the noun is there for
   * screen readers only. `lead` puts the acorn first (the balance chips).
   */
  interface Props {
    n: number;
    sign?: '+' | '−';
    lead?: boolean;
    /** The acorn's height (`Acorn`'s `size`). */
    size?: number | string;
    testid?: string;
  }

  let { n, sign, lead = false, size, testid }: Props = $props();
  const noun = $derived(`\u00a0${pluralForm(n, ACORN_FORMS)}`);
</script>

<span class="acorn-amount" class:lead data-testid={testid} data-acorns={n}>
  {#if lead}<Acorn {size} />{/if}{sign ?? ''}{n}{#if !lead}<Acorn {size} />{/if}<span
    class="sr-only"
  >
    {noun}
  </span>
</span>

<style>
  .acorn-amount {
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
  }
  .lead :global(.acorn) {
    margin-left: 0;
    margin-right: 0.2em;
  }
</style>

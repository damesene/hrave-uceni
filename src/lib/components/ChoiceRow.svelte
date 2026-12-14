<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { HTMLLiAttributes } from 'svelte/elements';

  /**
   * One choice in a dialog, the same row everywhere (inside a `ChoiceList`):
   * the picture in a fixed square on the left; on the right the name, a muted
   * line ("Vrabec: 0 z 3", a seed's shape and price) and under them the action
   * (a `btn btn-primary btn-sm`, or a calm note: short of acorns, locked).
   * Other attributes (`data-state`, `data-count`) go on the row.
   */
  interface Props extends Omit<HTMLLiAttributes, 'children'> {
    name: string;
    picture: Snippet;
    line?: Snippet;
    /** The action, or a note. */
    children?: Snippet;
    testid?: string;
  }
  let { name, picture, line, children, testid, ...rest }: Props = $props();
</script>

<li class="choice" data-testid={testid} {...rest}>
  <span class="picture" aria-hidden="true">{@render picture()}</span>
  <span class="text">
    <span class="name">{name}</span>
    {#if line}<span class="line">{@render line()}</span>{/if}
    {#if children}<span class="action">{@render children()}</span>{/if}
  </span>
</li>

<style>
  .choice {
    display: grid;
    grid-template-columns: 64px minmax(0, 1fr);
    align-items: center;
    gap: 12px;
    padding: 10px;
    border-radius: var(--radius-md);
    background: var(--card-solid);
    border: 1px solid var(--border);
    text-align: left;
  }
  .picture {
    display: block;
    width: 64px;
    height: 64px;
  }
  .text {
    display: grid;
    gap: 4px;
    justify-items: start;
    min-width: 0;
  }
  .name {
    font-weight: 800;
    line-height: 1.2;
  }
  .line {
    display: inline-flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px 8px;
    font-size: var(--fs-sm);
    font-weight: 700;
    color: var(--text-light);
  }
  .action {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    font-size: var(--fs-sm);
    font-weight: 700;
    color: var(--text-light);
  }
</style>

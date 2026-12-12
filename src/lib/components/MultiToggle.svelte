<script lang="ts">
  interface Option {
    value: string | number;
    label: string;
  }

  interface Props {
    options: Option[];
    value: string | number;
    onchange: (v: string | number) => void;
    /** Test hook: each option button gets data-testid `${testid}-${value}`. */
    testid?: string;
  }

  let { options, value, onchange, testid }: Props = $props();
</script>

<div class="toggle">
  {#each options as opt, i (opt.value)}
    {#if i > 0}<div class="sep"></div>{/if}
    <button
      class="seg"
      class:active={opt.value === value}
      data-testid={testid && `${testid}-${opt.value}`}
      onclick={() => onchange(opt.value)}
    >
      {opt.label}
    </button>
  {/each}
</div>

<style>
  .toggle {
    display: flex;
    align-items: center;
    border: 2px solid var(--border);
    border-radius: var(--radius-sm);
    background: var(--card-solid);
    overflow: hidden;
    flex-shrink: 0;
    /* Never wider than its row: long labels wrap inside their segment instead. */
    max-width: 100%;
  }

  .seg {
    align-self: stretch;
    min-height: 44px;
    padding: 2px 14px;
    line-height: 1.15;
    border: none;
    background: none;
    cursor: pointer;
    font-family: var(--font-display);
    font-size: 1rem;
    font-weight: 700;
    color: var(--text);
    transition: background 0.15s;
  }

  .seg:hover:not(.active) {
    background: var(--hover-bg);
  }
  .seg:focus-visible {
    outline-offset: -3px;
  }

  .seg.active {
    background: var(--subject-accent);
    color: var(--on-accent);
  }

  .sep {
    width: 1px;
    align-self: stretch;
    background: var(--border);
    flex-shrink: 0;
  }
</style>

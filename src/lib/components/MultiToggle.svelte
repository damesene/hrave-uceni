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
    border-radius: 10px;
    overflow: hidden;
    flex-shrink: 0;
  }

  .seg {
    height: 36px;
    padding: 0 14px;
    border: none;
    background: none;
    cursor: pointer;
    font-family: 'Baloo 2', sans-serif;
    font-size: 1rem;
    font-weight: 700;
    color: var(--text);
    transition: background 0.15s;
    white-space: nowrap;
  }

  .seg:hover:not(.active) {
    background: rgba(128, 128, 128, 0.12);
  }

  .seg.active {
    background: linear-gradient(135deg, #a78bfa, #7c3aed);
    color: white;
  }

  .sep {
    width: 1px;
    height: 36px;
    background: var(--border);
    flex-shrink: 0;
  }
</style>

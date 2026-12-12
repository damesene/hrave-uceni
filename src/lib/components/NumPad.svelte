<script lang="ts">
  /** The number keypad of the number games (Math Learn, Pyramids, Příklady, the clock), laid out like a phone's. */
  interface Props {
    /** A digit was pressed. */
    ondigit: (digit: number) => void;
    /** ⌫ was pressed. */
    onclear: () => void;
    /** ✓ was pressed. */
    onconfirm: () => void;
    /** Whether ✓ is on (there is an answer to confirm). */
    canConfirm: boolean;
    /** Every key off (Pyramids: no cell selected). */
    disabled?: boolean;
    /** The confirm key's text and name: Pyramids write a cell ("OK", "Zapsat"), not answer. */
    confirmLabel?: string;
    confirmName?: string;
  }
  let {
    ondigit,
    onclear,
    onconfirm,
    canConfirm,
    disabled = false,
    confirmLabel = '✓',
    confirmName = 'Potvrdit',
  }: Props = $props();
</script>

<div class="numpad">
  {#each [7, 8, 9, 4, 5, 6, 1, 2, 3] as n (n)}
    <button class="npbtn" data-testid="numpad-{n}" onclick={() => ondigit(n)} {disabled}>
      {n}
    </button>
  {/each}
  <button
    class="npbtn back"
    data-testid="numpad-back"
    aria-label="Smazat"
    onclick={onclear}
    {disabled}
  >
    ⌫
  </button>
  <button class="npbtn" data-testid="numpad-0" onclick={() => ondigit(0)} {disabled}> 0 </button>
  <button
    class="npbtn confirm"
    data-testid="numpad-confirm"
    aria-label={confirmName}
    onclick={onconfirm}
    disabled={disabled || !canConfirm}
  >
    {confirmLabel}
  </button>
</div>

<style>
  /* Number pad */
  /* A game short of height (Pyramids) sets --key-height and --key-gap. */
  .numpad {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: var(--key-gap, 10px);
    width: 100%;
    max-width: 280px;
    margin: 0 auto;
  }

  .npbtn {
    height: var(--key-height, 64px);
    border: 2px solid var(--border);
    border-radius: var(--radius-md);
    background: var(--card);
    font-family: var(--font-display);
    font-size: 1.6rem;
    font-weight: 700;
    color: var(--text);
    cursor: pointer;
    transition:
      transform 0.1s,
      box-shadow 0.1s;
    /* The same ledge as the buttons (global.css): a press pushes the key down. */
    box-shadow: 0 4px 0 var(--key-edge, var(--border));
  }

  @media (hover: hover) {
    .npbtn:hover:not(:disabled) {
      border-color: var(--hover-border);
    }
  }
  .npbtn:active:not(:disabled) {
    transform: translateY(3px);
    box-shadow: 0 1px 0 var(--key-edge, var(--border));
  }

  /* Delete: a plain key with a quieter glyph (not a warning). */
  .npbtn.back {
    color: var(--text-light);
    font-size: 1.4rem;
  }

  .npbtn.confirm {
    background: var(--subject-accent);
    color: var(--on-accent);
    border-color: transparent;
    --key-edge: color-mix(in srgb, var(--subject-accent) 78%, black);
    font-size: 1.6rem;
  }

  /* Off keys look off, ✓ and ⌫ included: after the key styles, so they win. */
  .npbtn:disabled,
  .npbtn.back:disabled,
  .npbtn.confirm:disabled {
    background: var(--disabled-bg);
    color: var(--disabled-text);
    border-color: transparent;
    box-shadow: none;
    cursor: not-allowed;
  }

  @media (max-width: 400px) {
    .npbtn {
      height: var(--key-height, 56px);
      font-size: 1.4rem;
    }
    .numpad {
      max-width: 240px;
      gap: var(--key-gap, 8px);
    }
  }
</style>

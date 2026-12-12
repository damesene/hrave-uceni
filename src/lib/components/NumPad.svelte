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
  }
  let { ondigit, onclear, onconfirm, canConfirm, disabled = false }: Props = $props();
</script>

<div class="numpad">
  {#each [7, 8, 9, 4, 5, 6, 1, 2, 3] as n (n)}
    <button class="npbtn" data-testid="numpad-{n}" onclick={() => ondigit(n)} {disabled}>
      {n}
    </button>
  {/each}
  <button class="npbtn back" data-testid="numpad-back" onclick={onclear} {disabled}> ⌫ </button>
  <button class="npbtn" data-testid="numpad-0" onclick={() => ondigit(0)} {disabled}> 0 </button>
  <button
    class="npbtn confirm"
    data-testid="numpad-confirm"
    onclick={onconfirm}
    disabled={disabled || !canConfirm}
  >
    ✓
  </button>
</div>

<style>
  /* Number pad */
  .numpad {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 10px;
    width: 100%;
    max-width: 280px;
    margin: 0 auto;
  }

  .npbtn {
    height: 64px;
    border: 2px solid var(--border);
    border-radius: 14px;
    background: var(--card);
    font-family: 'Baloo 2', sans-serif;
    font-size: 1.6rem;
    font-weight: 700;
    color: var(--text);
    cursor: pointer;
    transition: all 0.12s;
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.07);
  }

  .npbtn:hover:not(:disabled) {
    background: var(--hover-bg);
    transform: translateY(-2px);
  }
  .npbtn:active:not(:disabled) {
    transform: scale(0.93);
  }

  .npbtn:disabled {
    opacity: 0.35;
    cursor: not-allowed;
  }

  .npbtn.back {
    background: #fff1f1;
    color: var(--primary);
    border-color: #fecaca;
    font-size: 1.4rem;
  }

  .npbtn.back:disabled {
    background: #fff1f1;
  }

  .npbtn.confirm {
    background: linear-gradient(135deg, #5ba88a, #34d399);
    color: white;
    border-color: transparent;
    font-size: 1.6rem;
  }

  .npbtn.confirm:disabled {
    opacity: 0.35;
    cursor: not-allowed;
  }

  @media (max-width: 400px) {
    .npbtn {
      height: 56px;
      font-size: 1.4rem;
    }
    .numpad {
      max-width: 240px;
      gap: 8px;
    }
  }
</style>

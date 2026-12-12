<script lang="ts">
  interface Ing {
    name: string;
    emoji: string;
  }

  interface Props {
    unknownIng: Ing;
    measuredAmount: number;
    spoonSizes: readonly number[];
    onAdd: (n: number) => void;
    onClear: () => void;
    onBrew: () => void;
  }
  let { unknownIng, measuredAmount, spoonSizes, onAdd, onClear, onBrew }: Props = $props();

  /** Each spoon size its own colour (global.css), white text on all of them. */
  const SPOON_BG: Record<number, string> = {
    1: 'var(--spoon-1)',
    2: 'var(--spoon-2)',
    5: 'var(--spoon-5)',
    10: 'var(--spoon-10)',
  };
</script>

<div class="weighing">
  <div class="top-row">
    <div class="weighing-label">
      <span class="w-emoji">{unknownIng.emoji}</span>
      <span class="w-text">Odvaž <strong>{unknownIng.name}</strong></span>
    </div>
    <div class="scale">
      <span class="scale-num" data-testid="cauldron-measured">{measuredAmount}</span><span
        class="scale-unit"
      >
        g
      </span>
    </div>
  </div>
  <div class="spoons">
    {#each spoonSizes as s (s)}
      <button
        class="spoon"
        data-spoon
        data-testid="spoon-{s}"
        style="background: {SPOON_BG[s]}"
        onclick={() => onAdd(s)}
      >
        +{s}g
      </button>
    {/each}
    <button
      class="spoon clear"
      data-testid="spoon-clear"
      aria-label="Vysypat"
      onclick={onClear}
      disabled={measuredAmount === 0}
    >
      ✕
    </button>
  </div>
</div>

<button
  class="btn btn-primary btn-lg btn-block"
  data-testid="cauldron-brew"
  onclick={onBrew}
  disabled={measuredAmount === 0}
>
  🔮 Přidat do kotle!
</button>

<style>
  .weighing {
    width: 100%;
    background: var(--card);
    border: 2px solid var(--border);
    border-radius: 20px;
    padding: 10px 14px;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 10px;
    box-shadow: 0 3px 12px rgba(0, 0, 0, 0.06);
  }
  .top-row {
    display: grid;
    grid-template-columns: 1fr auto 1fr;
    align-items: center;
    gap: 10px;
    width: 100%;
  }
  /* The task wraps rather than being cut ("Odvaž Pavoučí síť"). */
  .weighing-label {
    font-size: 0.95rem;
    font-weight: 600;
    color: var(--text-light);
    display: flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
  }
  .w-text {
    line-height: 1.25;
    white-space: normal;
    overflow-wrap: anywhere;
  }
  .weighing-label strong {
    color: var(--text);
    font-weight: 700;
  }
  .w-emoji {
    font-size: 1.5rem;
    flex-shrink: 0;
  }

  .scale {
    background: var(--hover-bg);
    border: 3px solid var(--subject-accent);
    border-radius: 14px;
    padding: 4px 16px;
    box-shadow: 0 0 18px color-mix(in srgb, var(--subject-accent) 18%, transparent);
    line-height: 1;
    grid-column: 2;
    justify-self: center;
  }
  .scale-num {
    font-family: var(--font-display);
    font-size: 2.2rem;
    font-weight: 800;
    color: var(--accent-ink);
  }
  .scale-unit {
    font-family: var(--font-display);
    font-size: 1.05rem;
    font-weight: 600;
    color: var(--text-light);
  }

  /* Phones: the task beside the scale (it wraps), one row less above the spoons. */
  @media (max-width: 480px) {
    .top-row {
      grid-template-columns: 1fr auto;
      gap: 8px;
    }
    .scale {
      grid-column: 2;
      padding: 2px 12px;
    }
  }

  .spoons {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
    justify-content: center;
  }
  /* Child-facing: at least 48px; white text on every spoon colour is 5:1 or more. */
  .spoon {
    min-width: 56px;
    min-height: 48px;
    padding: 10px 16px;
    border: none;
    border-radius: 50px;
    font-family: var(--font-display);
    font-size: 1rem;
    font-weight: 700;
    color: white;
    cursor: pointer;
    transition: all 0.13s;
    box-shadow: 0 3px 10px rgba(0, 0, 0, 0.15);
  }
  @media (hover: hover) {
    .spoon:hover {
      transform: translateY(-3px);
      box-shadow: 0 6px 16px rgba(0, 0, 0, 0.2);
    }
  }
  .spoon:active {
    transform: scale(0.93);
  }
  .spoon.clear {
    background: var(--card) !important;
    color: var(--danger);
    border: 2px solid var(--danger-frame);
    box-shadow: none;
  }
  .spoon.clear:disabled {
    opacity: 0.3;
    cursor: not-allowed;
    transform: none;
  }

  @media (max-width: 500px) {
    .scale-num {
      font-size: 1.9rem;
    }
    .scale-unit {
      font-size: 0.95rem;
    }
    .scale {
      padding: 4px 12px;
    }
    .spoon {
      min-width: 48px;
      padding: 9px 12px;
      font-size: 0.95rem;
    }
    .w-emoji {
      font-size: 1.4rem;
    }
  }

  /* Phones (last, so it wins over the rules above): the whole panel on 360 × 740. */
  @media (max-width: 600px) {
    .weighing {
      padding: 6px 10px 8px;
      gap: 6px;
    }
    /* All spoons and ✕ in one row, also beside a desktop scrollbar at 360px. */
    .spoons {
      flex-wrap: nowrap;
      gap: 6px;
    }
    .spoon {
      min-width: 48px;
      padding: 10px 9px;
    }
    /* The brew button at the default height (48px) here, not the large 56px. */
    .btn-lg {
      min-height: 48px;
      padding-block: 6px;
    }
    .scale-num {
      font-size: 1.6rem;
    }
  }
</style>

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

  const SPOON_BG: Record<number, string> = {
    1: 'linear-gradient(135deg, #34d399, #059669)',
    2: 'linear-gradient(135deg, #60a5fa, #2563eb)',
    5: 'linear-gradient(135deg, #a78bfa, #7c3aed)',
    10: 'linear-gradient(135deg, #fb923c, #ea580c)',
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
      onclick={onClear}
      disabled={measuredAmount === 0}
    >
      ✕
    </button>
  </div>
</div>

<button
  class="brew-btn"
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
  .weighing-label {
    font-size: 0.95rem;
    font-weight: 600;
    color: var(--text-light);
    display: flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .w-text {
    line-height: 1.25;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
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
    border: 3px solid var(--purple);
    border-radius: 14px;
    padding: 4px 16px;
    box-shadow: 0 0 18px rgba(167, 139, 250, 0.18);
    line-height: 1;
    grid-column: 2;
    justify-self: center;
  }
  .scale-num {
    font-family: 'Baloo 2', sans-serif;
    font-size: 2.2rem;
    font-weight: 800;
    color: var(--purple);
  }
  .scale-unit {
    font-family: 'Baloo 2', sans-serif;
    font-size: 1.05rem;
    font-weight: 600;
    color: var(--text-light);
  }

  .spoons {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
    justify-content: center;
  }
  .spoon {
    padding: 10px 16px;
    border: none;
    border-radius: 50px;
    font-family: 'Baloo 2', sans-serif;
    font-size: 1rem;
    font-weight: 700;
    color: white;
    cursor: pointer;
    transition: all 0.13s;
    box-shadow: 0 3px 10px rgba(0, 0, 0, 0.15);
  }
  .spoon:hover {
    transform: translateY(-3px);
    box-shadow: 0 6px 16px rgba(0, 0, 0, 0.2);
  }
  .spoon:active {
    transform: scale(0.93);
  }
  .spoon.clear {
    background: var(--card) !important;
    color: var(--primary);
    border: 2px solid #fecaca;
    box-shadow: none;
  }
  .spoon.clear:disabled {
    opacity: 0.3;
    cursor: not-allowed;
    transform: none;
  }

  .brew-btn {
    width: 100%;
    padding: 14px;
    background: linear-gradient(135deg, #a78bfa, #7c3aed);
    border: none;
    border-radius: 20px;
    color: white;
    font-family: 'Baloo 2', sans-serif;
    font-size: 1.15rem;
    font-weight: 700;
    cursor: pointer;
    transition: all 0.2s;
    box-shadow: 0 6px 20px rgba(124, 58, 237, 0.4);
  }
  .brew-btn:hover:not(:disabled) {
    transform: translateY(-3px);
    box-shadow: 0 10px 28px rgba(124, 58, 237, 0.5);
  }
  .brew-btn:active:not(:disabled) {
    transform: scale(0.97);
  }
  .brew-btn:disabled {
    opacity: 0.35;
    cursor: not-allowed;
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
      padding: 9px 13px;
      font-size: 0.95rem;
    }
    .brew-btn {
      font-size: 1.05rem;
      padding: 12px;
    }
    .w-emoji {
      font-size: 1.4rem;
    }
  }
</style>

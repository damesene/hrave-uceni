<script lang="ts">
  import type { Field } from '#lib/games/world/clock.js';

  /**
   * A digital clock, "13:30". With `onselect` its two parts are fields the
   * child fills with the keypad: tapping a part selects it, missing digits
   * show as "_", the next one blinks in the selected part, and "hodiny" /
   * "minuty" stand under the parts.
   */
  interface Props {
    hours: string;
    minutes: string;
    /** The field the keypad types into (settable clock only). */
    active?: Field | null;
    /** The next digit replaces the active field: its whole value blinks instead of the next "_". */
    fresh?: boolean;
    /** Makes the parts fields; called with the tapped one. */
    onselect?: (field: Field) => void;
    /** Parts marked red after a wrong answer (the right value is not shown). */
    wrong?: readonly Field[];
    status?: 'playing' | 'correct' | 'wrong';
    testid?: string;
  }

  let {
    hours,
    minutes,
    active = null,
    fresh = false,
    onselect,
    wrong = [],
    status = 'playing',
    testid = 'clock-digital',
  }: Props = $props();

  const LABELS: Record<Field, string> = { hours: 'hodiny', minutes: 'minuty' };
</script>

{#snippet part(field: Field, value: string)}
  {#if onselect}
    {@const chars = value.padEnd(2, '_').split('')}
    {@const replacing = active === field && fresh && value !== ''}
    <span class="slot">
      <button
        class="part"
        class:active={active === field}
        class:wrong={wrong.includes(field)}
        data-testid="clock-digital-{field}"
        data-wrong={wrong.includes(field)}
        aria-label={field === 'hours' ? 'Hodiny' : 'Minuty'}
        aria-pressed={active === field}
        onclick={() => onselect(field)}
      >
        {#each chars as char, i (i)}<span
            class="char"
            class:caret={replacing ? i < value.length : active === field && i === value.length}
          >
            {char}
          </span>{/each}
      </button>
      <span class="label" class:active={active === field}>{LABELS[field]}</span>
    </span>
  {:else}
    <span class="part" data-testid="clock-digital-{field}">{value}</span>
  {/if}
{/snippet}

<div
  class="digital"
  class:settable={!!onselect}
  class:correct={status === 'correct'}
  class:wrong={status === 'wrong'}
  data-testid={testid}
  data-time="{hours}:{minutes}"
>
  {@render part('hours', hours)}
  <span class="colon">:</span>
  {@render part('minutes', minutes)}
</div>

<style>
  .digital {
    /* The display is dark in every theme: a light ring shows on it (7:1 on #1e293b). */
    --focus: #93c5fd;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 2px;
    padding: 10px 18px;
    border-radius: 20px;
    background: #1e293b;
    border: 4px solid #334155;
    box-shadow: inset 0 2px 10px rgba(0, 0, 0, 0.5);
    transition: border-color 0.2s;
  }

  /* Fields carry their labels underneath: the colon stays level with the digits. */
  .digital.settable {
    align-items: flex-start;
    padding: 8px 14px 6px;
  }

  .digital.correct {
    border-color: #10b981;
  }
  .digital.wrong {
    border-color: #ef4444;
  }

  .part,
  .colon {
    font-family: var(--font-display);
    font-size: 3.4rem;
    font-weight: 800;
    line-height: 1.1;
    color: #4ade80;
    font-variant-numeric: tabular-nums;
    text-shadow: 0 0 12px rgba(74, 222, 128, 0.45);
  }

  .digital.settable .colon {
    /* Level with the digits inside the 64px fields. */
    line-height: 64px;
    margin-top: 3px;
  }

  .slot {
    display: flex;
    flex-direction: column;
    align-items: center;
  }

  /* Fields keep their width while typed; a shown time is just its digits ("9:05"). */
  button.part {
    min-width: 2.4ch;
    text-align: center;
    min-height: 64px;
    padding: 0 6px;
    border: 3px solid transparent;
    border-radius: 12px;
    background: none;
    cursor: pointer;
  }

  /* The part the keypad types into: a bright frame, and the next digit blinks. */
  button.part.active {
    border-color: #93c5fd;
    background: rgba(96, 165, 250, 0.3);
  }

  .char.caret {
    color: #bfdbfe;
    animation: caretBlink 1s steps(1) infinite;
  }

  @keyframes caretBlink {
    50% {
      opacity: 0.15;
    }
  }

  /* A wrong part after an answer: red digits in a red frame (the right value is not shown). */
  button.part.wrong {
    border-color: #f87171;
    color: #f87171;
    text-shadow: 0 0 12px rgba(248, 113, 113, 0.5);
  }

  button.part.wrong.active {
    background: rgba(248, 113, 113, 0.2);
  }

  button.part:focus-visible {
    outline: 3px solid var(--focus);
    outline-offset: 2px;
  }

  .label {
    font-family: var(--font-body);
    font-size: 0.85rem;
    font-weight: 700;
    line-height: 1.2;
    color: #94a3b8;
  }

  .label.active {
    color: #bfdbfe;
  }

  /* Narrow phones: smaller digits; a shown time also a lower frame, so the answer and
     the keypad fit under it (fit.spec). */
  @media (max-width: 400px) {
    .part,
    .colon {
      font-size: 2.6rem;
    }
    .digital:not(.settable) {
      padding: 2px 16px;
    }
  }
</style>

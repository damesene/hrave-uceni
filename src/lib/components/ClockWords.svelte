<script lang="ts">
  import {
    czechPlural,
    DAY_PART_INFO,
    DAY_PARTS,
    HOUR_FORMS,
    MINUTE_FORMS,
    type ClockPart,
    type DayPart,
    type Field,
    type NounForms,
  } from '#lib/games/world/clock.js';

  /**
   * "__ hodin __ minut": the time written by the child. The two numbers are
   * fields filled with the keypad (tapping one selects it); the words after
   * them follow the number typed (1 hodina, 2 hodiny, 5 hodin). A digital
   * clock also asks the part of the day (ráno ... v noci), five buttons.
   */

  interface Props {
    hours: string;
    minutes: string;
    active: Field | null;
    onselect: (field: Field) => void;
    /** Shown (and chosen) only when `onpart` is given. */
    part: DayPart | null;
    onpart?: (part: DayPart) => void;
    /** Parts marked red after a wrong answer (the right value is not shown). */
    wrong?: readonly ClockPart[];
    /** No changes while an answer is shown. */
    disabled?: boolean;
  }

  let {
    hours,
    minutes,
    active,
    onselect,
    part,
    onpart,
    wrong = [],
    disabled = false,
  }: Props = $props();

  /** An empty field reads like "5": "__ hodin __ minut". */
  const noun = (value: string, forms: NounForms) =>
    czechPlural(value === '' ? 5 : Number(value), forms);
</script>

{#snippet field(name: Field, value: string, forms: NounForms)}
  <span class="pair">
    <button
      class="field"
      class:active={active === name}
      class:wrong={wrong.includes(name)}
      data-testid="clock-words-{name}"
      data-wrong={wrong.includes(name)}
      aria-label={name === 'hours' ? 'Hodiny' : 'Minuty'}
      aria-pressed={active === name}
      {disabled}
      onclick={() => onselect(name)}
    >
      {value || '__'}
    </button>
    <span class="noun" data-testid="clock-words-{name}-noun">{noun(value, forms)}</span>
  </span>
{/snippet}

<div class="words">
  <div class="fields">
    {@render field('hours', hours, HOUR_FORMS)}
    {@render field('minutes', minutes, MINUTE_FORMS)}
  </div>
  {#if onpart}
    <div
      class="parts"
      class:wrong={wrong.includes('part')}
      role="group"
      aria-label="Část dne"
      data-testid="clock-parts"
      data-wrong={wrong.includes('part')}
    >
      {#each DAY_PARTS as p (p)}
        <button
          class="part"
          class:chosen={part === p}
          data-testid="clock-part-{p}"
          aria-pressed={part === p}
          aria-keyshortcuts={DAY_PART_INFO[p].key.toUpperCase()}
          {disabled}
          onclick={() => onpart(p)}
        >
          <span class="part-icon" aria-hidden="true">{DAY_PART_INFO[p].icon}</span>
          {DAY_PART_INFO[p].word}
        </button>
      {/each}
    </div>
  {/if}
</div>

<style>
  .words {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 10px;
    width: 100%;
  }

  .fields {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 8px 16px;
  }

  .pair {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .field {
    min-width: 64px;
    height: 56px;
    padding: 0 8px;
    border: 3px solid var(--border);
    border-radius: 14px;
    background: var(--card);
    font-family: 'Baloo 2', sans-serif;
    font-size: 1.8rem;
    font-weight: 800;
    color: var(--orange);
    font-variant-numeric: tabular-nums;
    cursor: pointer;
  }

  /* Blue: purple marks speech. */
  .field.active {
    border-color: var(--blue);
    background: var(--hover-bg);
  }

  .field:disabled {
    cursor: default;
  }

  .noun {
    min-width: 4.6em;
    font-family: 'Baloo 2', sans-serif;
    font-size: 1.3rem;
    font-weight: 700;
    color: var(--text);
  }

  /* A wrong number after an answer: red frame and digits (the right value is not shown). */
  .field.wrong {
    border-color: #dc2626;
    color: #dc2626;
    background: var(--wrong-bg);
  }

  /* Five big buttons: one row on wide screens, 3 + 2 on phones. */
  .parts {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 8px;
    width: 100%;
    max-width: 640px;
  }

  .part {
    flex: 1 1 96px;
    max-width: 150px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0;
    min-height: 56px;
    padding: 4px 6px;
    border: 3px solid var(--border);
    border-radius: 16px;
    background: var(--card);
    font-family: 'Baloo 2', sans-serif;
    font-size: 1.05rem;
    font-weight: 700;
    line-height: 1.15;
    color: var(--text);
    cursor: pointer;
  }

  /* Chosen: filled, with a light edge (no dark frame that reads like focus). */
  .part.chosen {
    border-color: #c4b5fd;
    background: linear-gradient(135deg, #a78bfa, #7c3aed);
    color: white;
  }

  /* The wrong part of the day: the child's choice framed in red. */
  .parts.wrong .part.chosen {
    border-color: #dc2626;
    box-shadow: 0 0 0 3px #fecaca;
  }

  /* A focus ring for the keyboard only, never after a click or a tap. */
  .part:focus {
    outline: none;
  }
  .part:focus-visible {
    outline: 3px solid var(--blue);
    outline-offset: 2px;
  }

  .part:disabled {
    cursor: default;
  }

  /* Narrow phones keep both numbers on one line. */
  @media (max-width: 400px) {
    .fields {
      column-gap: 10px;
    }
    .noun {
      min-width: 3.6em;
      font-size: 1.2rem;
    }
  }

  .part-icon {
    font-size: 1.4rem;
    line-height: 1.1;
  }

  @media (max-width: 400px) {
    .part {
      flex-basis: 90px;
      font-size: 1rem;
    }
  }
</style>

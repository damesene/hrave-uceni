<script lang="ts">
  import {
    czechPlural,
    DAY_PART_INFO,
    DAY_PARTS,
    HOUR_FORMS,
    MINUTE_FORMS,
    SCHOOL_FORM_INFO,
    SCHOOL_FORMS,
    type ClockPart,
    type DayPart,
    type Field,
    type NounForms,
    type SchoolForm,
  } from '#lib/games/world/clock.js';

  /**
   * "__ hodin __ minut": the time written by the child. The two numbers are
   * fields filled with the keypad (tapping one selects it); the words after
   * them follow the number typed (1 hodina, 2 hodiny, 5 hodin). A digital
   * clock also asks the part of the day (ráno ... v noci), five buttons.
   *
   * With `onform` (school forms on a quarter) the child picks the form, four
   * buttons (celá, čtvrt na, půl, tři čtvrtě na), and types only the hour said:
   * "čtvrt na __", "půl __", "__ hodin" for a whole hour.
   */

  interface Props {
    hours: string;
    minutes: string;
    active: Field | null;
    onselect: (field: Field) => void;
    /** Shown (and chosen) only when `onpart` is given. */
    part: DayPart | null;
    onpart?: (part: DayPart) => void;
    /** Shown (and chosen) only when `onform` is given; then there are no minutes. */
    form?: SchoolForm | null;
    onform?: (form: SchoolForm) => void;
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
    form = null,
    onform,
    wrong = [],
    disabled = false,
  }: Props = $props();

  /** An empty field reads like "5": "__ hodin __ minut". */
  const noun = (value: string, forms: NounForms) =>
    czechPlural(value === '' ? 5 : Number(value), forms);
</script>

{#snippet field(name: Field, value: string, forms: NounForms | null)}
  <span class="pair">
    <button
      class="field"
      class:active={active === name}
      class:wrong={wrong.includes(name)}
      class:is-wrong={wrong.includes(name)}
      data-testid="clock-words-{name}"
      data-wrong={wrong.includes(name)}
      aria-label={name === 'hours' ? 'Hodiny' : 'Minuty'}
      aria-pressed={active === name}
      {disabled}
      onclick={() => onselect(name)}
    >
      {value || '__'}
    </button>
    {#if forms}
      <span class="noun" data-testid="clock-words-{name}-noun">{noun(value, forms)}</span>
    {/if}
  </span>
{/snippet}

<div class="words" class:school={!!onform}>
  {#if onform}
    <div
      class="choices forms"
      class:wrong={wrong.includes('form')}
      role="group"
      aria-label="Zápis času"
      data-testid="clock-forms"
      data-wrong={wrong.includes('form')}
    >
      {#each SCHOOL_FORMS as f (f)}
        <button
          class="choice"
          class:chosen={form === f}
          data-testid="clock-form-{f}"
          aria-pressed={form === f}
          aria-keyshortcuts={SCHOOL_FORM_INFO[f].key.toUpperCase()}
          {disabled}
          onclick={() => onform(f)}
        >
          {SCHOOL_FORM_INFO[f].label}
        </button>
      {/each}
    </div>
    <!-- The sentence the child builds: "čtvrt na __", "půl __", "__ hodin"; the hour alone before a form is chosen. -->
    <div class="fields sentence" data-testid="clock-school-words">
      <span class="line">
        {#if form && form !== 'whole'}
          <span class="lead" data-testid="clock-form-words">{SCHOOL_FORM_INFO[form].words}</span>
        {/if}
        {@render field('hours', hours, form === 'whole' ? HOUR_FORMS : null)}
      </span>
    </div>
  {:else}
    <div class="fields">
      {@render field('hours', hours, HOUR_FORMS)}
      {@render field('minutes', minutes, MINUTE_FORMS)}
    </div>
  {/if}
  {#if onpart}
    <div
      class="choices parts"
      class:wrong={wrong.includes('part')}
      role="group"
      aria-label="Část dne"
      data-testid="clock-parts"
      data-wrong={wrong.includes('part')}
    >
      {#each DAY_PARTS as p (p)}
        <button
          class="choice part"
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

  .pair,
  .line {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .field {
    min-width: 64px;
    height: 56px;
    padding: 0 8px;
    border: 3px solid var(--border);
    border-radius: var(--radius-md);
    background: var(--card);
    font-family: var(--font-display);
    font-size: 1.8rem;
    font-weight: 800;
    color: var(--subject-ink);
    font-variant-numeric: tabular-nums;
    cursor: pointer;
  }

  /* Blue: purple marks speech. */
  .field.active {
    border-color: var(--hover-border);
    background: var(--hover-bg);
  }

  .field:disabled {
    cursor: default;
  }

  .noun {
    min-width: 4.6em;
    font-family: var(--font-display);
    font-size: 1.3rem;
    font-weight: 700;
    color: var(--text);
  }

  /* A wrong number after an answer: red frame and digits (the right value is not shown). */
  .field.wrong {
    color: var(--danger);
  }

  /* The words before the hour: "čtvrt na", "půl", "tři čtvrtě na". */
  .lead {
    font-family: var(--font-display);
    font-size: 1.3rem;
    font-weight: 700;
    color: var(--text);
  }

  /* Big buttons: the five parts of the day (one row on wide screens, 3 + 2 on
     phones) and the four school forms (one row, 2 + 2 on phones). */
  .choices {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 8px;
    width: 100%;
    max-width: 640px;
  }

  .choice {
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
    border-radius: var(--radius-md);
    background: var(--card);
    font-family: var(--font-display);
    font-size: 1.05rem;
    font-weight: 700;
    line-height: 1.15;
    color: var(--text);
    cursor: pointer;
  }

  /* Chosen: filled, with a light edge (no dark frame that reads like focus). */
  .choice.chosen {
    border-color: var(--subject-accent);
    background: var(--subject-accent);
    color: var(--on-accent);
  }

  /* The wrong part of the day or form: the child's choice framed in red. */
  .choices.wrong .choice.chosen {
    border-color: var(--danger-frame);
    box-shadow: 0 0 0 3px var(--danger-frame);
  }

  /* A focus ring for the keyboard only (a click or a tap shows none: global.css). */
  .choice:focus-visible {
    outline: 3px solid var(--focus);
    outline-offset: 2px;
  }

  .choice:disabled {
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

  /* The four forms in one row; labels wrap on narrow phones, 2 × 2 on a phone on its side. */
  .forms .choice {
    flex: 1 1 0;
    max-width: 140px;
    min-height: 52px;
    padding: 4px;
    white-space: nowrap;
  }

  /* Wide screens: the sentence ("půl __") beside the forms, so the keypad stays on the screen
     under a shown dial; it keeps its width, so the forms do not move when it changes. */
  @media (min-width: 720px) {
    .words.school {
      flex-direction: row;
      flex-wrap: wrap;
      justify-content: center;
      gap: 10px 16px;
    }
    .words.school .forms {
      width: 450px;
    }
    .words.school .sentence {
      width: 190px;
      justify-content: flex-start;
    }
    .words.school .parts {
      flex-basis: 100%;
    }
  }

  @media (max-width: 400px) {
    .choice {
      flex-basis: 90px;
      font-size: 1rem;
    }
    /* The four forms in one row, words on two lines: the keypad stays on the screen. */
    .forms .choice {
      flex-basis: 0;
      min-width: 0;
      max-width: none;
      min-height: 52px;
      padding: 2px;
      font-size: 0.95rem;
      line-height: 1.05;
      white-space: normal;
    }
  }

  /* A phone on its side (ClockGame puts the words left of the dial): forms 2 × 2, the
     sentence under them, centred. */
  @media (orientation: landscape) and (max-height: 500px) {
    .words.school .forms {
      width: 100%;
    }
    .forms .choice {
      flex-basis: 40%;
      max-width: none;
      min-height: 48px;
      padding: 2px;
      font-size: 0.95rem;
      line-height: 1.05;
      white-space: normal;
    }
    .words.school .sentence {
      width: 100%;
      justify-content: center;
    }
    .field {
      height: 48px;
    }
    /* The part of the day in three and two, beside the forms (ClockGame). */
    .parts .choice {
      flex: 1 1 28%;
      min-height: 52px;
      font-size: 0.95rem;
    }
  }
</style>

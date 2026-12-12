<script lang="ts">
  import { pillsPerRow, pillStates, progressText, type RoundResult } from '#lib/progress.js';

  /**
   * The progress of every game: one rounded pill per round, no numbers or icons.
   * Right is light green, wrong darker red with fine stripes (a texture, not
   * only a colour), the current round a taller outline in the text colour (never
   * the subject colour, which would read as right or wrong), the rest a neutral
   * track; a game without judging fills its done rounds with the subject colour.
   * Up to 12 pills in a row, more wrap into balanced rows. One progressbar for
   * screen readers ("Otázka 6 z 10, správně 4, špatně 1"); the pills are hidden.
   */
  interface Props {
    /** The finished rounds in order (a round may be judged while still current). */
    results: readonly (RoundResult | undefined)[];
    /** Rounds in the game. */
    count: number;
    /** The round being played; the first without a result when left out. */
    current?: number;
    /** What a round is, capitalised, for screen readers ("Otázka", "Dvojice"). */
    label?: string;
    /** The game judges rounds: screen readers hear the right and wrong counts. */
    scored?: boolean;
    /** The top of the card below it: a divider line instead of the bottom corners. */
    attached?: boolean;
  }

  let {
    results,
    count,
    current,
    label = 'Kolo',
    scored = false,
    attached = false,
  }: Props = $props();

  const at = $derived(current ?? results.length);
  const pills = $derived(pillStates(results, count, at));
  const perRow = $derived(pillsPerRow(count));
  const done = $derived(results.filter((r) => r !== undefined).length);
</script>

<div class="progress" class:attached data-testid="game-progress">
  <div
    class="pills"
    style:--per-row={perRow}
    role="progressbar"
    aria-valuemin={0}
    aria-valuemax={count}
    aria-valuenow={done}
    aria-valuetext={progressText(label, results, count, at, scored)}
  >
    {#each pills as pill, i (i)}
      <span
        class="pill {pill.state}"
        class:now={pill.current}
        data-testid="progress-pill"
        data-state={pill.state}
        data-current={pill.current || undefined}
        aria-hidden="true"
      ></span>
    {/each}
  </div>
</div>

<style>
  .progress {
    width: 100%;
    padding: 8px 12px;
    margin-bottom: 10px;
    background: var(--glass-fill);
    backdrop-filter: var(--glass-blur);
    border: 2px solid var(--glass-border);
    border-radius: var(--radius);
    box-shadow: var(--glass-shadow);
  }
  /* The top of the game card: the card's frame goes on below the divider. */
  .progress.attached {
    margin-bottom: 0;
    padding: 10px 14px;
    /* As wide as the card's own frame. */
    border-width: 3px 3px 1.5px;
    border-bottom-color: var(--border);
    border-radius: var(--radius) var(--radius) 0 0;
    box-shadow: none;
    transition: border-color 0.2s;
  }
  /* One frame: the strip's border follows the card's (read aloud, right, wrong); the divider stays. */
  /* Read aloud: the strip takes the card's speaking look (global.css, .speaking). */
  @media (hover: hover) {
    .progress.attached:has(+ :global(.joined:hover:not(.speaking, .good, .bad))) {
      border-color: var(--hover-border) var(--hover-border) var(--border);
    }
  }
  .progress.attached:has(+ :global(.good)) {
    border-color: var(--success-frame) var(--success-frame) var(--border);
  }
  .progress.attached:has(+ :global(.bad)) {
    border-color: var(--danger-frame) var(--danger-frame) var(--border);
  }

  .pills {
    display: grid;
    grid-template-columns: repeat(var(--per-row), minmax(0, 1fr));
    gap: 6px 5px;
    align-items: center;
  }

  /* Narrow phones: a little less padding, so 10 pills in a row stay 25px wide or more (360px). */
  @media (max-width: 420px) {
    .progress,
    .progress.attached {
      padding: 8px 10px;
    }
    .pills {
      column-gap: 4px;
    }
  }

  .pill {
    display: block;
    height: 12px;
    border-radius: 6px;
    background: var(--progress-future);
  }
  .pill.right {
    background: var(--progress-right);
  }
  .pill.wrong {
    background: repeating-linear-gradient(
      135deg,
      var(--progress-wrong) 0 4px,
      var(--progress-wrong-stripe) 4px 7px
    );
  }
  .pill.done {
    background: var(--subject-accent);
  }
  /* The dark themes: the lighter subject colour, as bright as the green. */
  :global(body:is(.evening, .night)) .pill.done {
    background: var(--subject-ink);
  }
  /* The round being played: taller; empty with a text-coloured outline until judged. */
  .pill.now {
    height: 16px;
    border-radius: 8px;
  }
  .pill.current {
    background: var(--card-solid);
    box-shadow: inset 0 0 0 3px var(--text);
  }
  /* Judged but still being played (a wrong first try): its colour, ringed in the text colour. */
  .pill.now:not(.current) {
    outline: 2.5px solid var(--text);
    outline-offset: 1.5px;
  }
</style>

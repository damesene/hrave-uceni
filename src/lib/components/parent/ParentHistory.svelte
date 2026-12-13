<script lang="ts">
  import { formatDuration, resultSummary } from '#lib/data/scoring.js';
  import type { ParentNames } from '#lib/parent-names.js';
  import type { HistoryFile, HistoryGame } from '#lib/progress/files.js';

  /**
   * "Historie" in the parent view (A19, F3): the games of each day loaded,
   * newest first (date, game and unit, result and medal, time), each opening
   * to its wrong answers and what the child answered where the game keeps it.
   * A day whose file is broken says so; the others are not affected.
   */
  interface Props {
    histories: readonly HistoryFile[];
    broken: readonly string[];
    names: ParentNames;
  }
  let { histories, broken, names }: Props = $props();

  type Day = { day: string; history: HistoryFile | null };
  const days = $derived<Day[]>(
    [
      ...histories.map((h) => ({ day: h.day, history: h })),
      ...broken.map((day) => ({ day, history: null })),
    ].sort((a, b) => (a.day < b.day ? 1 : a.day > b.day ? -1 : 0)),
  );

  /** "neděle 13. 12." (the history's day is a UTC date; shown as that date). */
  const dateWords = (day: string) =>
    new Date(`${day}T12:00:00.000Z`).toLocaleDateString('cs-CZ', {
      weekday: 'long',
      day: 'numeric',
      month: 'numeric',
      timeZone: 'UTC',
    });

  const clock = (iso: string) =>
    new Date(iso).toLocaleTimeString('cs-CZ', { hour: 'numeric', minute: '2-digit' });

  function outcome(game: HistoryGame): string {
    if (game.result) {
      const summary = resultSummary(game.result);
      return `${summary.medal} ${game.result.correct} z ${game.result.total}`;
    }
    if (!game.finished) return 'nedohráno';
    return game.practised.length > 0 ? `procvičeno ${game.practised.length}` : 'dohráno';
  }

  const wrongOf = (game: HistoryGame) => game.answers.filter((a) => !a.right);
</script>

{#snippet line(game: HistoryGame)}
  <span class="time">{clock(game.started)}</span>
  <span class="game">{names.game(game.game, game.variant)}</span>
  <span class="outcome">{outcome(game)}</span>
  {#if game.seconds !== undefined}<span class="took">{formatDuration(game.seconds)}</span>{/if}
{/snippet}

<section class="history glass no-print" data-testid="parent-history">
  <h3>Historie</h3>
  {#if days.length === 0}
    <p class="empty">V tomto období se nehrálo.</p>
  {/if}
  {#each days as { day, history } (day)}
    <div class="day" data-testid="parent-day" data-day={day}>
      <h4>{dateWords(day)}</h4>
      {#if !history}
        <p class="empty" data-testid="parent-day-broken">Tento den se nepodařilo přečíst.</p>
      {:else}
        <ul>
          {#each history.games as game (game.id)}
            {@const wrong = wrongOf(game)}
            <li data-testid="parent-game" data-game={game.game}>
              {#if wrong.length > 0}
                <details>
                  <summary>
                    {@render line(game)}
                  </summary>
                  <ul class="wrong" data-testid="parent-wrong">
                    {#each wrong as answer, i (i)}
                      <li>
                        <span class="name">{names.item(answer.item)}</span>
                        {#if names.detail(answer.item)}
                          <span class="detail">{names.detail(answer.item)}</span>
                        {/if}
                        {#if answer.g}
                          <span class="given" data-testid="parent-given">odpověď: {answer.g}</span>
                        {/if}
                      </li>
                    {/each}
                  </ul>
                </details>
              {:else}
                <div class="plain">{@render line(game)}</div>
              {/if}
            </li>
          {/each}
          {#each history.actions ?? [] as action (action.at + action.item)}
            <li class="action" data-testid="parent-action">
              {clock(action.at)} · rodič: {names.item(action.item)}
              {action.action === 'known' ? 'označeno, že umí' : 'vynulováno'}
            </li>
          {/each}
        </ul>
      {/if}
    </div>
  {/each}
</section>

<style>
  .history {
    border-radius: var(--radius-lg);
    padding: 12px 14px;
    color: var(--text);
  }
  h3 {
    font-family: var(--font-display);
    font-size: var(--fs-lg);
    line-height: 1.2;
  }
  h4 {
    margin-top: 10px;
    font-size: var(--fs-sm);
    font-weight: 800;
    color: var(--text-light);
    text-transform: capitalize;
  }
  ul {
    list-style: none;
    display: grid;
    gap: 4px;
    margin-top: 4px;
  }
  .empty {
    margin-top: 6px;
    font-weight: 700;
  }

  summary,
  .plain {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 2px 10px;
    min-height: 44px;
    padding: 6px 10px;
    border-radius: var(--radius-md);
    background: var(--card-solid);
    border: 2px solid var(--border);
    font-weight: 700;
  }
  summary {
    cursor: pointer;
  }
  .time,
  .took {
    color: var(--text-light);
    font-variant-numeric: tabular-nums;
  }
  .game {
    flex: 1 1 160px;
    min-width: 0;
  }

  .wrong {
    padding: 4px 10px 6px 24px;
  }
  .wrong li {
    display: flex;
    flex-wrap: wrap;
    gap: 2px 10px;
    font-size: var(--fs-sm);
  }
  .name {
    font-weight: 800;
  }
  .detail,
  .given {
    color: var(--text-light);
    font-weight: 600;
  }

  .action {
    font-size: var(--fs-sm);
    color: var(--text-light);
    font-weight: 600;
    padding: 2px 10px;
  }
</style>

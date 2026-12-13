<script lang="ts">
  import { plural } from '#lib/czech.js';
  import { formatDuration, resultSummary } from '#lib/data/scoring.js';
  import Icon from '#lib/components/Icon.svelte';
  import { gameSubject, type ParentNames } from '#lib/parent-names.js';
  import type { HistoryFile, HistoryGame } from '#lib/progress/files.js';
  import { durationWords, localHistory } from '#lib/progress/parent.js';

  /**
   * "Historie" in the parent view (A19, F3): one line per day (the child's
   * local day: games, time, wrong answers), newest first, opening to a
   * compact list: each game on a line (time, game and unit, result) with
   * its wrong answers after it (`jacket → „jaket“`, the right answer and
   * what the child answered where the game keeps it), and the parent's
   * changes. A day whose file is broken says so; the others are not
   * affected.
   */
  interface Props {
    histories: readonly HistoryFile[];
    /** UTC days whose file did not parse. */
    broken: readonly string[];
    names: ParentNames;
  }
  let { histories, broken, names }: Props = $props();

  type Day =
    | { day: string; broken: false; games: HistoryGame[]; actions: HistoryFile['actions'] }
    | { day: string; broken: true };
  const days = $derived<Day[]>(
    [
      ...localHistory(histories).map((d) => ({ ...d, broken: false as const })),
      ...broken.map((day) => ({ day, broken: true as const })),
    ].sort((a, b) => (a.day < b.day ? 1 : a.day > b.day ? -1 : 0)),
  );

  /** "St 9. 12." (a calendar day: shown as that date). */
  const dateWords = (day: string) =>
    new Date(`${day}T12:00:00.000Z`).toLocaleDateString('cs-CZ', {
      weekday: 'short',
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
  const wrongIn = (games: readonly HistoryGame[]) =>
    games.reduce((n, g) => n + wrongOf(g).length, 0);
  const secondsIn = (games: readonly HistoryGame[]) =>
    games.reduce((n, g) => n + (g.seconds ?? 0), 0);

  /** "3 hry · 12 min · ✗5 · rodič 2×". */
  function summary(games: readonly HistoryGame[], actions: number): string {
    const parts = [plural(games.length, ['hra', 'hry', 'her']), durationWords(secondsIn(games))];
    const wrong = wrongIn(games);
    if (wrong > 0) parts.push(`✗${wrong}`);
    if (actions > 0) parts.push(`rodič ${actions}×`);
    return parts.join(' · ');
  }
</script>

<section class="history glass no-print" data-testid="parent-history">
  <h3>Historie</h3>
  {#if days.length === 0}
    <p class="empty">V tomto období se nehrálo.</p>
  {/if}
  <ul class="days">
    {#each days as d (d.day + d.broken)}
      <li data-testid="parent-day" data-day={d.day}>
        {#if d.broken}
          <p class="line broken" data-testid="parent-day-broken">
            <span class="date">{dateWords(d.day)}</span> Tento den se nepodařilo přečíst.
          </p>
        {:else}
          <details>
            <summary class="line" data-testid="parent-day-summary">
              <span class="date">{dateWords(d.day)}</span>
              <span class="sum">{summary(d.games, d.actions?.length ?? 0)}</span>
            </summary>
            <ul class="games">
              {#each d.games as game (game.id)}
                {@const wrongAnswers = wrongOf(game)}
                {@const subject = gameSubject(game.game)}
                <li data-testid="parent-game" data-game={game.game}>
                  <span class="game">
                    <span class="time">{clock(game.started)}</span>
                    <span class="what" title={names.game(game.game, game.variant, game.grade)}>
                      {#if subject}<span class="subject" data-testid="parent-game-subject">
                          <span class="subject-icon" aria-hidden="true">
                            <Icon id={subject.icon} size={16} />
                          </span><span class="subject-name">{`${subject.name} · `}</span>
                        </span>{/if}{names.game(game.game, game.variant, game.grade, !subject)}
                    </span>
                    <span class="outcome">{outcome(game)}</span>
                    {#if game.seconds !== undefined}
                      <span class="time">{formatDuration(game.seconds)}</span>
                    {/if}
                  </span>
                  {#if wrongAnswers.length > 0}
                    <span class="wrong" data-testid="parent-wrong">
                      {#each wrongAnswers as answer, i (i)}
                        <span class="answer" data-testid="parent-answer">
                          {names.expected(answer.item)}{#if answer.g}
                            <span class="given" data-testid="parent-given">
                              {` → „${answer.g}“`}
                            </span>
                          {/if}
                        </span>{#if i < wrongAnswers.length - 1}<span class="sep">, </span>{/if}
                      {/each}
                    </span>
                  {/if}
                </li>
              {/each}
              {#each d.actions ?? [] as action (action.at + action.item)}
                <li class="action" data-testid="parent-action">
                  {clock(action.at)} rodič: {names.item(action.item)}
                  {action.action === 'known' ? '– umí' : '– vynulováno'}
                </li>
              {/each}
            </ul>
          </details>
        {/if}
      </li>
    {/each}
  </ul>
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
  ul {
    list-style: none;
  }
  .days {
    display: grid;
    gap: 2px;
    margin-top: 6px;
  }
  .empty {
    margin-top: 6px;
    font-weight: 700;
  }

  .line {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0 10px;
    min-height: 44px;
    padding: 10px 8px;
    border-radius: var(--radius-md);
    background: var(--card-solid);
    font-weight: 700;
  }
  summary.line {
    cursor: pointer;
  }
  .date {
    font-weight: 800;
    min-width: 5.5em;
    text-transform: capitalize;
  }
  .sum,
  .broken {
    color: var(--text-light);
  }

  .games {
    display: grid;
    gap: 4px;
    padding: 4px 8px 8px 16px;
    font-size: var(--fs-sm);
  }
  .game {
    display: flex;
    flex-wrap: wrap;
    gap: 0 8px;
    font-weight: 700;
  }
  /* The game's name on one line: on a phone the subject is its icon (its name for screen readers). */
  .what {
    flex: 1 1 0;
    min-width: 0;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
  .subject-icon {
    display: inline-block;
    margin-right: 4px;
    vertical-align: -3px;
  }
  @media (max-width: 600px) {
    .subject-name {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
  }
  .time {
    color: var(--text-light);
    font-variant-numeric: tabular-nums;
  }
  .wrong {
    display: block;
    padding-left: 12px;
    font-weight: 700;
  }
  .given {
    color: var(--text-light);
  }
  .action {
    color: var(--text-light);
    font-weight: 600;
  }
</style>

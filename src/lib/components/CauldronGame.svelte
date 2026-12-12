<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import { timer } from '#lib/state/timer.svelte.js';
  import { after, gameKey } from '#lib/utils.js';
  import { playEffect } from '#lib/audio/effects.js';
  import { cancelSpeech } from '#lib/speech/tts.js';
  import { destroySignal, sequence } from '#lib/lifecycle.js';
  import type { CauldronData } from '#lib/content/types.js';
  import type { CauldronIngredientCount } from '#lib/curriculum/settings.js';
  import {
    brewKind,
    cauldronAmounts,
    cauldronRound,
    liquidColor as mixLiquid,
    type BrewKind,
    type CauldronPhase,
    type CauldronRound,
  } from '#lib/games/math/cauldron.js';
  import { storyPicker } from '#lib/games/math/stories.js';
  import CauldronPot from './CauldronPot.svelte';
  import CauldronCustomer from './CauldronCustomer.svelte';
  import CauldronRecipe from './CauldronRecipe.svelte';
  import CauldronWeighing from './CauldronWeighing.svelte';
  import { scoreSummary } from '#lib/data/scoring.js';
  import GameDone from './GameDone.svelte';
  import GameProgress from './GameProgress.svelte';
  import { judged, type RoundResult } from '#lib/progress.js';

  interface Props {
    /** Leave the game; the route page navigates to the section menu. */
    onexit: () => void;
    maxNum: number;
    count: number;
    ingFilter: CauldronIngredientCount;
    /** Ingredients, recipes and customers (validated by the play page's load). */
    content: CauldronData;
  }
  let { maxNum, count, ingFilter, content, onexit }: Props = $props();

  // Content comes from the page load and does not change while the game is mounted.
  // svelte-ignore state_referenced_locally
  const { ingredients, recipes } = content;
  // svelte-ignore state_referenced_locally
  const stories = storyPicker(content.customers);

  function genRound(): CauldronRound {
    const amounts = cauldronAmounts(recipes, ingFilter, maxNum);
    return cauldronRound(amounts, ingredients, stories.next());
  }

  let round = $state(0);
  /** Each round's first answer, for the progress pills. */
  let results = $state.raw<RoundResult[]>([]);
  /** Right first tries: read from the pills, so the score and the pills cannot differ. */
  const score = $derived(results.filter((r) => r === 'right').length);
  let measuredAmount = $state(0);
  let phase = $state<CauldronPhase>('intro');
  let kind = $state<BrewKind>('perfect');
  // The first round is ready on the first frame (synchronous init); the intro timers start on mount.
  let cur = $state(genRound());
  /**
   * The customer's line as a value: the same line in the next round does not
   * change it, so only the new `round` stops a reading (ReadAloud's `turn`).
   */
  const customerLine = $derived(cur.customerLine);

  let introDropsCompleted = $state(0);
  let droppingEmoji = $state<string | null>(null);
  let dropAnimKey = $state(0);
  let floatingEmojis = $state<(string | null)[]>([]);

  const destroyed = destroySignal();
  /** The running round animation (intro drops or brewing); a restart stops it. */
  const animation = sequence(destroyed);

  /** Shows the emoji of ingredient `idx` floating on the liquid, or clears it. */
  function setFloating(idx: number, emoji: string | null) {
    const next = [...floatingEmojis];
    next[idx] = emoji;
    floatingEmojis = next;
  }

  /** Drops the known ingredients in one by one, then lets the child weigh. */
  function startIntro() {
    const signal = animation.start();
    phase = 'intro';
    introDropsCompleted = 0;
    droppingEmoji = null;
    floatingEmojis = cur.ingredients.map(() => null);
    measuredAmount = 0;

    const knownIndices = cur.ingredients.flatMap((_, idx) => (idx === cur.unknownIdx ? [] : [idx]));

    let step = 0;
    function dropNext() {
      if (step >= knownIndices.length) {
        droppingEmoji = null;
        phase = 'playing';
        return;
      }
      const idx = knownIndices[step];
      const ing = cur.ingredients[idx];
      droppingEmoji = ing.emoji;
      dropAnimKey++;
      after(
        520,
        () => {
          introDropsCompleted = step + 1;
          setFloating(idx, ing.emoji);
          step++;
          after(320, dropNext, signal);
        },
        signal,
      );
    }
    after(400, dropNext, signal);
  }

  function addAmount(n: number) {
    if (phase !== 'intro' && phase !== 'playing') return;
    measuredAmount = Math.min(measuredAmount + n, maxNum);
  }

  function clearAmount() {
    if (phase !== 'intro' && phase !== 'playing') return;
    measuredAmount = 0;
  }

  /** Drops the weighed ingredient in; a perfect brew moves on, any other lets the child weigh again. */
  function brew() {
    if (phase !== 'playing' || measuredAmount === 0) return;
    phase = 'brewing';
    const ui = cur.unknownIdx;
    const unknown = cur.ingredients[ui];
    droppingEmoji = unknown.emoji;
    dropAnimKey++;
    const signal = animation.start();
    after(
      500,
      () => {
        setFloating(ui, unknown.emoji);
        kind = brewKind(measuredAmount, cur.correctAnswer);
        phase = 'feedback';
        void playEffect(kind === 'perfect' ? 'correct' : 'wrong', destroyed);
        if (kind === 'perfect') {
          results = judged(results, round, 'right');
          after(1600, nextRound, signal);
        } else {
          results = judged(results, round, 'wrong');
          after(
            2200,
            () => {
              setFloating(ui, null);
              measuredAmount = 0;
              phase = 'playing';
            },
            signal,
          );
        }
      },
      signal,
    );
  }

  function nextRound() {
    round++;
    if (round >= count) {
      phase = 'done';
      timer.stop();
      return;
    }
    cur = genRound();
    startIntro();
  }

  function restart() {
    round = 0;
    results = [];
    measuredAmount = 0;
    stories.reset();
    cur = genRound();
    startIntro();
    timer.start();
  }

  let gameEl = $state<HTMLElement>();

  function handleKey(e: KeyboardEvent) {
    if (e.key !== 'Enter' || !gameKey(e, gameEl)) return;
    // A focused button keeps its Enter (the customer read aloud, ✕, brew); spoons still brew.
    const target = e.target as HTMLElement | null;
    if (target?.closest('button') && !target.closest('[data-spoon]')) return;
    // Nothing weighed yet: no brew, Enter stays with the focused button.
    if (phase !== 'playing' || measuredAmount === 0) return;
    // The key is the game's: a focused button is not clicked as well.
    e.preventDefault();
    brew();
  }

  onMount(() => {
    timer.start();
    startIntro();
  });
  onDestroy(() => timer.hide());
  // Backstop for the customer's line read aloud (ReadAloud stops it too).
  onDestroy(cancelSpeech);

  const liquidColor = $derived(
    mixLiquid(
      cur.ingredients,
      cur.unknownIdx,
      phase === 'intro' ? introDropsCompleted : cur.ingredients.length,
      phase === 'brewing' || phase === 'feedback',
    ),
  );

  const spoonSizes = $derived(maxNum >= 15 ? [1, 2, 5, 10] : [1, 2, 5]) as readonly number[];
  const unknownIng = $derived(cur.ingredients[cur.unknownIdx]);

  const feedbackMsg = $derived.by(() => {
    if (kind === 'perfect') return '✨ Lektvar zazářil! Výborně!';
    if (kind === 'weak') return '💧 Skoro! Zkus znovu.';
    return '💥 PUF! Zkus to znovu!';
  });
</script>

<svelte:window onkeydown={handleKey} />

<div
  class="game"
  bind:this={gameEl}
  data-testid="cauldron"
  data-answer={cur.correctAnswer}
  data-total={cur.total}
  data-phase={phase}
>
  {#if phase !== 'done'}
    <!-- As wide as in every other game, also when the board is wide. -->
    <div class="progress">
      <GameProgress {results} {count} current={round} label="Lektvar" scored />
    </div>

    <!-- Wide screens: the order and recipe beside the pot and the scale; narrow ones stack them. -->
    <div class="board">
      <div class="col">
        <CauldronCustomer
          name={cur.customerName}
          emoji={cur.customerEmoji}
          line={customerLine}
          {round}
        />

        <CauldronRecipe round={cur} {measuredAmount} {phase} {kind} />
      </div>

      <div class="col">
        <CauldronPot
          {liquidColor}
          {phase}
          {kind}
          dropEmoji={droppingEmoji}
          dropKey={dropAnimKey}
          {floatingEmojis}
        />

        {#if phase === 'feedback'}
          <div
            class="feedback-msg"
            class:f-perfect={kind === 'perfect'}
            class:f-weak={kind === 'weak'}
            class:f-explode={kind === 'explosion'}
          >
            {feedbackMsg}
          </div>
        {/if}

        {#if phase === 'intro' || phase === 'playing'}
          <CauldronWeighing
            {unknownIng}
            {measuredAmount}
            {spoonSizes}
            onAdd={addAmount}
            onClear={clearAmount}
            onBrew={brew}
          />
        {/if}
      </div>
    </div>
  {:else}
    <GameDone
      summary={scoreSummary(score, count, 'správných lektvarů')}
      exitLabel="📋 Výběr her"
      onrestart={restart}
      {onexit}
    />
  {/if}
</div>

<style>
  .game {
    width: 100%;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 12px;
    padding-bottom: 28px;
  }

  .progress {
    width: 100%;
    max-width: 660px;
  }
  .board,
  .col {
    display: contents;
  }
  @media (min-width: 1000px) {
    .game {
      --wide: min(1040px, 100vw - 64px);
      width: var(--wide);
      margin-inline: calc((100% - var(--wide)) / 2);
    }
    .board {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 24px;
      width: 100%;
      align-items: center;
    }
    .col {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 12px;
      min-width: 0;
    }
  }

  .feedback-msg {
    font-family: var(--font-display);
    font-size: 1.1rem;
    font-weight: 700;
    padding: 10px 22px;
    border-radius: var(--radius-pill);
    text-align: center;
    animation: fadeUp 0.3s ease-out;
  }
  @keyframes fadeUp {
    from {
      opacity: 0;
      transform: translateY(6px);
    }
    to {
      opacity: 1;
      transform: translateY(0);
    }
  }
  .f-perfect {
    color: var(--success);
    background: var(--correct-bg);
  }
  .f-weak {
    color: var(--warning);
    background: var(--hover-bg);
  }
  .f-explode {
    color: var(--danger);
    background: var(--wrong-bg);
  }

  /*
   * Phones: a small pot (CauldronPot) beside the recipe instead of under it, and
   * tighter gaps, so the weighing, the spoons and the brew button stay on the
   * screen (e2e: 360 × 740).
   */
  @media (max-width: 600px) {
    .game {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      align-items: center;
      gap: 6px 8px;
    }
    .game > :global(*),
    .col > :global(*) {
      grid-column: 1 / -1;
    }
    .col > :global(.recipe-scroll) {
      grid-column: 1;
    }
    .col > :global(.wrap) {
      grid-column: 2;
    }
    .progress :global(.progress) {
      margin-bottom: 0;
    }
  }
</style>

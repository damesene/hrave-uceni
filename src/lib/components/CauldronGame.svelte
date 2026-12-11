<script lang="ts">
  import { onMount } from 'svelte';
  import { after, gameKey } from '#lib/utils.js';
  import { playEffect } from '#lib/audio/effects.js';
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
  import MathDone from './MathDone.svelte';
  import MathProgress from './MathProgress.svelte';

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
  let score = $state(0);
  let measuredAmount = $state(0);
  let phase = $state<CauldronPhase>('intro');
  let kind = $state<BrewKind>('perfect');
  // The first round is ready on the first frame (synchronous init); the intro timers start on mount.
  let cur = $state(genRound());

  let introDropsCompleted = $state(0);
  let droppingEmoji = $state<string | null>(null);
  let dropAnimKey = $state(0);
  let floatingEmojis = $state<(string | null)[]>([]);
  let attemptedWrong = $state(false);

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
    attemptedWrong = false;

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
          if (!attemptedWrong) score++;
          after(1600, nextRound, signal);
        } else {
          attemptedWrong = true;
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
      return;
    }
    cur = genRound();
    startIntro();
  }

  function restart() {
    round = 0;
    score = 0;
    measuredAmount = 0;
    stories.reset();
    cur = genRound();
    startIntro();
  }

  let gameEl = $state<HTMLElement>();

  function handleKey(e: KeyboardEvent) {
    if (e.key !== 'Enter' || !gameKey(e, gameEl)) return;
    // Nothing weighed yet: no brew, Enter stays with the focused button.
    if (phase !== 'playing' || measuredAmount === 0) return;
    // The key is the game's: a focused button is not clicked as well.
    e.preventDefault();
    brew();
  }

  onMount(startIntro);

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
    <MathProgress {round} {count} colors={['#a78bfa', '#c4b5fd']} />

    <CauldronCustomer name={cur.customerName} emoji={cur.customerEmoji} line={cur.customerLine} />

    <CauldronRecipe round={cur} {measuredAmount} {phase} {kind} />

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
  {:else}
    <MathDone
      {score}
      {count}
      label="správných lektvarů"
      exitLabel="📋 Nastavení"
      restartColors={['#a78bfa', '#7c3aed']}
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

  .feedback-msg {
    font-family: 'Baloo 2', sans-serif;
    font-size: 1.1rem;
    font-weight: 700;
    padding: 10px 22px;
    border-radius: 50px;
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
    color: var(--green);
    background: var(--correct-bg);
  }
  .f-weak {
    color: var(--orange);
    background: var(--hover-bg);
  }
  .f-explode {
    color: var(--primary);
    background: var(--wrong-bg);
  }
</style>

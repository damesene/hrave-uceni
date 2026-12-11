<script lang="ts">
  import type { ArithmeticKind, ArithmeticProblem } from '#lib/games/math/arithmetic.js';

  interface Props {
    kind: ArithmeticKind;
    problem: ArithmeticProblem;
    /** The digits typed so far. */
    input: string;
    /** `playing` while the child types, then the verdict on the answer. */
    status: 'playing' | 'correct' | 'wrong';
  }

  let { kind, problem, input, status }: Props = $props();

  const op = $derived(kind === 'addition' ? '+' : '−');
</script>

<div class="problem" data-testid="mathlearn-problem" data-answer={problem.answer}>
  <span class="num-large">{problem.a}</span>
  <span class="op-large">{op}</span>
  <span class="num-large">{problem.b}</span>
  <span class="op-large">=</span>
  <div
    class="answer-box"
    class:answer-filled={input !== '' && status === 'playing'}
    class:answer-correct={status === 'correct'}
    class:answer-wrong={status === 'wrong'}
  >
    {#if status === 'wrong'}
      <span class="answer-typed-wrong">{input}</span>
      <span class="answer-reveal">→ {problem.answer}</span>
    {:else}
      <span class="answer-val">{status === 'playing' ? input || '?' : problem.answer}</span>
    {/if}
  </div>
</div>

<style>
  .problem {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-top: 4px;
    flex-wrap: wrap;
    justify-content: center;
  }

  .num-large {
    font-family: 'Baloo 2', sans-serif;
    font-size: 2.4rem;
    font-weight: 700;
    color: var(--text);
    min-width: 2ch;
    text-align: center;
  }

  .op-large {
    font-family: 'Baloo 2', sans-serif;
    font-size: 2rem;
    font-weight: 600;
    color: var(--text-light);
  }

  .answer-box {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 4px;
    min-width: 64px;
    height: 56px;
    padding: 0 12px;
    border-radius: 14px;
    border: 3px solid var(--border);
    background: var(--card);
    transition: all 0.2s;
  }

  .answer-box.answer-filled {
    border-color: var(--blue);
    background: var(--hover-bg);
  }
  .answer-box.answer-correct {
    border-color: var(--green);
    background: var(--correct-bg);
  }
  .answer-box.answer-wrong {
    border-color: var(--primary);
    background: var(--wrong-bg);
  }

  .answer-val {
    font-family: 'Baloo 2', sans-serif;
    font-size: 2rem;
    font-weight: 700;
    color: var(--text);
  }

  .answer-typed-wrong {
    font-family: 'Baloo 2', sans-serif;
    font-size: 1.4rem;
    font-weight: 700;
    color: var(--primary);
    text-decoration: line-through;
  }

  .answer-reveal {
    font-family: 'Baloo 2', sans-serif;
    font-size: 1.4rem;
    font-weight: 700;
    color: var(--green);
  }

  @media (max-width: 500px) {
    .num-large {
      font-size: 2rem;
    }
  }
</style>

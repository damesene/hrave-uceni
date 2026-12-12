<script lang="ts">
  import { OP_SIGN, type Problem } from '#lib/games/math/problems.js';

  /**
   * Příklady: the problem in one line ("47 + 28 = ?") with the answer box. The box has a
   * fixed width, so the numbers never move while the child types.
   */
  interface Props {
    problem: Problem;
    /** The typed answer; empty shows "?". */
    input: string;
    /** How the answer box looks: nothing typed, typed, marked wrong, right. */
    status: 'empty' | 'typed' | 'wrong' | 'correct';
  }

  let { problem, input, status }: Props = $props();
</script>

<div
  class="problem"
  data-testid="problems-problem"
  data-op={problem.op}
  data-a={problem.a}
  data-b={problem.b}
  data-answer={problem.answer}
>
  <span class="sr-only" data-testid="problems-spoken">
    {problem.a}
    {problem.op === 'add' ? 'plus' : 'minus'}
    {problem.b} se rovná {input || 'otazník'}
  </span>
  <div class="line" aria-hidden="true" data-testid="problems-line">
    <span class="num" data-testid="problems-a">{problem.a}</span>
    <span class="sign">{OP_SIGN[problem.op]}</span>
    <span class="num" data-testid="problems-b">{problem.b}</span>
    <span class="sign">=</span>
    <span class="answer" data-testid="problems-answer" data-state={status}>{input || '?'}</span>
  </div>
</div>

<style>
  .problem {
    width: 100%;
    background: var(--card);
    box-shadow: var(--shadow);
    border-radius: 20px;
    padding: 20px 24px;
  }

  /* One row that never wraps, centred. */
  .line {
    --size: clamp(2.2rem, 10vw, 3.6rem);
    display: flex;
    flex-wrap: nowrap;
    white-space: nowrap;
    align-items: center;
    justify-content: center;
    gap: 10px;
    font-family: 'Baloo 2', sans-serif;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    line-height: 1.2;
    color: var(--text);
  }

  .num {
    font-size: var(--size);
  }

  .sign {
    font-size: calc(var(--size) * 0.8);
    color: var(--text-light);
  }

  /* A fixed box: it never changes size, so the numbers stay where they are. */
  .answer {
    flex: none;
    box-sizing: border-box;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: var(--size);
    font-variant-numeric: tabular-nums;
    width: calc(3ch + 24px);
    height: 1.4em;
    border: 3px solid var(--border);
    border-radius: 14px;
    transition:
      border-color 0.2s,
      background 0.2s;
  }

  .answer[data-state='empty'] {
    color: var(--text-light);
  }
  .answer[data-state='typed'] {
    border-color: var(--blue);
    background: var(--hover-bg);
  }
  .answer[data-state='wrong'] {
    border-color: var(--primary);
    background: var(--wrong-bg);
    color: var(--primary);
  }
  .answer[data-state='correct'] {
    border-color: var(--green);
    background: var(--correct-bg);
  }

  /* Read by screen readers, not shown. */
  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    margin: -1px;
    padding: 0;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
    border: 0;
  }

  @media (max-width: 400px) {
    .problem {
      padding: 14px 12px;
    }
    .line {
      --size: clamp(1.8rem, 8.5vw, 3.6rem);
      gap: 6px;
    }
  }
</style>

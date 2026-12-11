<script lang="ts">
  import { after } from '#lib/utils.js';
  import {
    answerDigits,
    arithmeticProblem,
    type ArithmeticKind,
  } from '#lib/games/math/arithmetic.js';
  import { scoreMedal } from '#lib/data/scoring.js';
  import { destroySignal, sequence } from '#lib/lifecycle.js';

  interface Props {
    /** Leave the game; the route page navigates to the section menu. */
    onexit: () => void;
    kind: ArithmeticKind;
    maxNum: number;
    count: number;
  }

  let { kind, maxNum, count, onexit }: Props = $props();

  let round = $state(0);
  let score = $state(0);
  let a = $state(0);
  let b = $state(0);
  let input = $state('');
  let phase = $state<'playing' | 'feedback' | 'done'>('playing');
  let lastCorrect = $state(false);
  let correctAns = $state(0);

  function genProblem() {
    const problem = arithmeticProblem(kind, maxNum);
    a = problem.a;
    b = problem.b;
    correctAns = problem.answer;
    input = '';
  }

  /** Addition answers reach maxNum, subtraction answers maxNum − 1. */
  const digits = $derived(answerDigits(maxNum));

  function pressNum(n: number) {
    if (phase !== 'playing') return;
    if ((input + String(n)).length <= digits) input += String(n);
  }

  function pressBack() {
    if (phase !== 'playing') return;
    input = '';
  }

  /** The pause after an answer; leaving or restarting stops it. */
  const feedback = sequence(destroySignal());

  function pressConfirm() {
    if (phase !== 'playing' || !input) return;
    lastCorrect = parseInt(input, 10) === correctAns;
    if (lastCorrect) score++;
    phase = 'feedback';
    after(
      lastCorrect ? 1100 : 2200,
      () => {
        round++;
        if (round >= count) {
          phase = 'done';
          return;
        }
        genProblem();
        phase = 'playing';
      },
      feedback.start(),
    );
  }

  function restart() {
    feedback.stop();
    round = 0;
    score = 0;
    genProblem();
    phase = 'playing';
  }

  function handleKey(e: KeyboardEvent) {
    if (e.key >= '0' && e.key <= '9') pressNum(+e.key);
    else if (e.key === 'Backspace') pressBack();
    else if (e.key === 'Enter') pressConfirm();
  }

  // The first problem exists before the first render (no empty 0 + 0 frame).
  genProblem();

  // ── SVG visualization ────────────────────────────────────────────────────────

  const S = 260; // SVG canvas (square)
  const P = 10; // outer padding
  const RGAP = 8; // gap between the two rectangles
  const DPAD = 8; // padding inside each rectangle
  const DGAP = 4; // gap between dots

  // Dot size: 5 rows fill the available height exactly
  const sz = (S - P * 2 - DPAD * 2 - DGAP * 4) / 5; // 41.6 px

  interface Dot {
    cx: number;
    cy: number;
    r: number;
  }

  // Minimum rect width to fit ceil(n/5) columns without clipping
  function minRectW(n: number): number {
    const cols = Math.ceil(n / 5);
    return cols * sz + Math.max(0, cols - 1) * DGAP + DPAD * 2;
  }

  // Place n dots column-major starting at grid index `offset`, within a grid sized for `total`
  function placeDots(
    n: number,
    offset: number,
    rx: number,
    ry: number,
    rw: number,
    total: number,
  ): Dot[] {
    if (n <= 0) return [];
    const cols = Math.ceil(total / 5);
    const gridW = cols * sz + (cols - 1) * DGAP;
    const sx = rx + DPAD + (rw - DPAD * 2 - gridW) / 2;
    const sy = ry + DPAD;
    return Array.from({ length: n }, (_, k) => {
      const i = offset + k;
      return {
        cx: sx + Math.floor(i / 5) * (sz + DGAP) + sz / 2,
        cy: sy + (i % 5) * (sz + DGAP) + sz / 2,
        r: (sz / 2) * 0.84,
      };
    });
  }

  interface RectData {
    x: number;
    y: number;
    w: number;
    h: number;
    fill: string;
    bg: string;
    stroke: string;
    dots: Dot[];
    fadedFill?: string;
    fadedCross?: string;
    fadedDots?: Dot[];
  }

  const viz = $derived.by((): RectData[] => {
    const innerW = S - P * 2 - RGAP;
    const innerH = S - P * 2;

    function splitWidths(na: number, nb: number, total: number): [number, number] {
      const minA = minRectW(na),
        minB = minRectW(nb);
      let wA = Math.round((na / total) * innerW);
      let wB = innerW - wA;
      if (minA + minB <= innerW) {
        if (wA < minA) {
          wA = minA;
          wB = innerW - minA;
        } else if (wB < minB) {
          wB = minB;
          wA = innerW - minB;
        }
      } else {
        if (minA <= minB && wA < minA) {
          wA = minA;
          wB = innerW - minA;
        } else if (minB < minA && wB < minB) {
          wB = minB;
          wA = innerW - minB;
        }
      }
      return [wA, wB];
    }

    if (kind === 'addition') {
      const [wA, wB] = splitWidths(a, b, a + b);
      const xA = P,
        xB = P + wA + RGAP;
      return [
        {
          x: xA,
          y: P,
          w: wA,
          h: innerH,
          fill: '#5BA88A',
          bg: 'rgba(91,168,138,0.14)',
          stroke: '#3d8c6b',
          dots: placeDots(a, 0, xA, P, wA, a),
        },
        {
          x: xB,
          y: P,
          w: wB,
          h: innerH,
          fill: '#60A5FA',
          bg: 'rgba(96,165,250,0.14)',
          stroke: '#3b82f6',
          dots: placeDots(b, 0, xB, P, wB, b),
        },
      ];
    } else {
      // One rect with all `a` dots: first `c` green, last `b` gray-blue, visually one group
      const c = a - b;
      const w = S - P * 2;
      return [
        {
          x: P,
          y: P,
          w,
          h: innerH,
          fill: '#5BA88A',
          bg: 'rgba(91,168,138,0.14)',
          stroke: '#3d8c6b',
          dots: placeDots(c, 0, P, P, w, a),
          fadedFill: '#8BAAA4',
          fadedCross: '#4E7B73',
          fadedDots: placeDots(b, c, P, P, w, a),
        },
      ];
    }
  });

  const opSymbol = $derived(kind === 'addition' ? '+' : '−');
  const medal = $derived(scoreMedal(score, count));
  const progressPct = $derived((round / count) * 100);
</script>

<svelte:window onkeydown={handleKey} />

<div
  class="game"
  class:flash-correct={phase === 'feedback' && lastCorrect}
  class:flash-wrong={phase === 'feedback' && !lastCorrect}
>
  {#if phase !== 'done'}
    <div class="progress-wrap">
      <div class="progress-bar" style="width: {progressPct}%"></div>
      <span class="progress-label">{round + 1} / {count}</span>
    </div>

    <div class="problem" data-testid="mathlearn-problem" data-answer={correctAns}>
      <span class="num-large">{a}</span>
      <span class="op-large">{opSymbol}</span>
      <span class="num-large">{b}</span>
      <span class="op-large">=</span>
      <div
        class="answer-box"
        class:answer-filled={input !== '' && phase === 'playing'}
        class:answer-correct={phase === 'feedback' && lastCorrect}
        class:answer-wrong={phase === 'feedback' && !lastCorrect}
      >
        {#if phase === 'feedback' && !lastCorrect}
          <span class="answer-typed-wrong">{input}</span>
          <span class="answer-reveal">→ {correctAns}</span>
        {:else}
          <span class="answer-val">{phase === 'playing' ? input || '?' : correctAns}</span>
        {/if}
      </div>
    </div>

    <!-- SVG visualization -->
    <svg class="viz-svg" viewBox="0 0 {S} {S}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        {#each viz as rect, i (i)}
          <clipPath id="rc{i}">
            <rect x={rect.x} y={rect.y} width={rect.w} height={rect.h} rx="8" />
          </clipPath>
        {/each}
      </defs>

      <!-- Outer frame -->
      <rect
        x={P / 2}
        y={P / 2}
        width={S - P}
        height={S - P}
        rx="14"
        ry="14"
        fill="rgba(255,255,255,0.55)"
        stroke="#E8E8E8"
        stroke-width="2"
      />

      {#each viz as rect, i (i)}
        <!-- Rectangle background -->
        <rect
          x={rect.x}
          y={rect.y}
          width={rect.w}
          height={rect.h}
          rx="8"
          ry="8"
          fill={rect.bg}
          stroke={rect.stroke}
          stroke-width="2"
        />

        <!-- Dots clipped to their rectangle -->
        <g clip-path="url(#rc{i})">
          {#each rect.dots as dot, d (d)}
            <circle cx={dot.cx} cy={dot.cy} r={dot.r} fill={rect.fill} />
          {/each}
          {#if rect.fadedDots}
            {#each rect.fadedDots as dot, d (d)}
              <circle cx={dot.cx} cy={dot.cy} r={dot.r} fill={rect.fadedFill} />
              <line
                x1={dot.cx - dot.r * 0.55}
                y1={dot.cy - dot.r * 0.55}
                x2={dot.cx + dot.r * 0.55}
                y2={dot.cy + dot.r * 0.55}
                stroke={rect.fadedCross}
                stroke-width="2.5"
                stroke-linecap="round"
              />
              <line
                x1={dot.cx + dot.r * 0.55}
                y1={dot.cy - dot.r * 0.55}
                x2={dot.cx - dot.r * 0.55}
                y2={dot.cy + dot.r * 0.55}
                stroke={rect.fadedCross}
                stroke-width="2.5"
                stroke-linecap="round"
              />
            {/each}
          {/if}
        </g>
      {/each}
    </svg>

    {#if phase === 'feedback'}
      <div class="feedback-banner" class:ok={lastCorrect} class:nok={!lastCorrect}>
        {lastCorrect ? '✓ Správně!' : `✗ Správně bylo ${correctAns}`}
      </div>
    {/if}

    {#if phase === 'playing'}
      <div class="numpad">
        {#each [7, 8, 9, 4, 5, 6, 1, 2, 3] as n (n)}
          <button class="npbtn" data-testid="numpad-{n}" onclick={() => pressNum(n)}>{n}</button>
        {/each}
        <button class="npbtn back" data-testid="numpad-back" onclick={pressBack}>⌫</button>
        <button class="npbtn" data-testid="numpad-0" onclick={() => pressNum(0)}>0</button>
        <button
          class="npbtn confirm"
          data-testid="numpad-confirm"
          onclick={pressConfirm}
          disabled={!input}
        >
          ✓
        </button>
      </div>
    {/if}
  {:else}
    <div class="done" data-testid="done-screen">
      <div class="done-medal">{medal}</div>
      <div class="done-score" data-testid="done-score">{score} / {count}</div>
      <div class="done-label">správných odpovědí</div>
      <div class="done-btns">
        <button class="btn-action restart" data-testid="done-restart" onclick={restart}>
          🔄 Znovu
        </button>
        <button class="btn-action home" data-testid="done-home" onclick={onexit}> 📋 Výběr </button>
      </div>
    </div>
  {/if}
</div>

<style>
  .game {
    width: 100%;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 14px;
    padding-bottom: 24px;
    transition: background 0.2s;
    border-radius: 16px;
  }

  .flash-correct {
    background: rgba(52, 211, 153, 0.12);
  }
  .flash-wrong {
    background: rgba(255, 107, 107, 0.1);
  }

  /* Progress */
  .progress-wrap {
    width: 100%;
    height: 10px;
    background: var(--border);
    border-radius: 10px;
    position: relative;
    overflow: hidden;
  }

  .progress-bar {
    height: 100%;
    background: linear-gradient(90deg, #5ba88a, #34d399);
    border-radius: 10px;
    transition: width 0.4s ease;
  }

  .progress-label {
    position: absolute;
    right: 0;
    top: 14px;
    font-size: 0.8rem;
    font-weight: 600;
    color: var(--text-light);
  }

  /* Equation */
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

  /* SVG visualization */
  .viz-svg {
    width: 100%;
    max-width: 280px;
    aspect-ratio: 1;
    display: block;
    filter: drop-shadow(0 4px 12px rgba(0, 0, 0, 0.07));
  }

  /* Feedback banner */
  .feedback-banner {
    font-family: 'Baloo 2', sans-serif;
    font-size: 1.4rem;
    font-weight: 700;
    padding: 10px 28px;
    border-radius: 50px;
  }

  .feedback-banner.ok {
    color: #059669;
    background: var(--correct-bg);
  }
  .feedback-banner.nok {
    color: #dc2626;
    background: var(--wrong-bg);
  }

  /* Number pad */
  .numpad {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 10px;
    width: 100%;
    max-width: 280px;
  }

  .npbtn {
    height: 64px;
    border: 2px solid var(--border);
    border-radius: 14px;
    background: var(--card);
    font-family: 'Baloo 2', sans-serif;
    font-size: 1.6rem;
    font-weight: 700;
    color: var(--text);
    cursor: pointer;
    transition: all 0.12s;
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.07);
  }

  .npbtn:hover {
    background: var(--hover-bg);
    transform: translateY(-2px);
  }
  .npbtn:active {
    transform: scale(0.93);
  }

  .npbtn.back {
    background: #fff1f1;
    color: var(--primary);
    border-color: #fecaca;
    font-size: 1.4rem;
  }

  .npbtn.confirm {
    background: linear-gradient(135deg, #5ba88a, #34d399);
    color: white;
    border-color: transparent;
    font-size: 1.6rem;
  }

  .npbtn.confirm:disabled {
    opacity: 0.4;
    cursor: not-allowed;
    transform: none;
  }

  /* Done screen */
  .done {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 12px;
    padding: 32px 16px;
    text-align: center;
  }

  .done-medal {
    font-size: 5rem;
  }

  .done-score {
    font-family: 'Baloo 2', sans-serif;
    font-size: 3rem;
    font-weight: 800;
    color: var(--text);
  }

  .done-label {
    font-size: 1rem;
    color: var(--text-light);
    font-weight: 600;
  }

  .done-btns {
    display: flex;
    gap: 12px;
    margin-top: 8px;
  }

  .btn-action {
    padding: 14px 28px;
    border-radius: 50px;
    border: none;
    font-family: 'Baloo 2', sans-serif;
    font-size: 1rem;
    font-weight: 700;
    cursor: pointer;
    transition: all 0.2s;
    box-shadow: 0 4px 14px rgba(0, 0, 0, 0.1);
  }

  .btn-action:hover {
    transform: translateY(-2px);
    box-shadow: 0 6px 20px rgba(0, 0, 0, 0.15);
  }
  .btn-action:active {
    transform: scale(0.96);
  }

  .btn-action.restart {
    background: linear-gradient(135deg, #60a5fa, #a78bfa);
    color: white;
  }
  .btn-action.home {
    background: linear-gradient(135deg, #94a3b8, #64748b);
    color: white;
  }

  @media (max-width: 500px) {
    .num-large {
      font-size: 2rem;
    }
    .npbtn {
      height: 56px;
      font-size: 1.4rem;
    }
    .numpad {
      max-width: 260px;
      gap: 8px;
    }
  }
</style>

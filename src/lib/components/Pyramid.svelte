<script lang="ts">
  import { goto } from '$app/navigation';
  import { untrack } from 'svelte';
  import { mathUrl } from '#lib/stores/math.js';
  import { generatePyramid, type PyrType } from '#lib/pyramid.js';

  interface Props {
    kind: PyrType;
    maxNum: number;
    difficulty: number;
    noDuplicates: boolean;
  }

  let { kind, maxNum, difficulty, noDuplicates }: Props = $props();

  interface Cell {
    value: number;
    given: boolean;
    input: string;
    status: 'idle' | 'correct' | 'wrong';
  }

  // Row indices:  Row 0: [0]  Row 1: [1,2]  Row 2: [3,4,5]  Row 3: [6,7,8,9]
  const ROWS = [[0], [1, 2], [3, 4, 5], [6, 7, 8, 9]] as const;

  // Fill order: bottom row L→R, then each row up L→R
  const FILL_ORDER = [6, 7, 8, 9, 3, 4, 5, 1, 2, 0] as const;

  const GIVEN_OPTIONS: ReadonlyArray<ReadonlyArray<readonly number[]>> = [
    [[6, 7, 8, 9]],
    [
      [3, 7, 8, 9],
      [6, 7, 8, 5],
    ],
    [
      [3, 7, 8, 5],
      [3, 4, 8, 9],
      [6, 7, 4, 5],
    ],
    [
      [3, 4, 5, 6],
      [3, 4, 5, 7],
      [3, 4, 5, 8],
      [3, 4, 5, 9],
    ],
    [
      [1, 5, 7, 8],
      [2, 3, 7, 8],
      [1, 3, 8, 9],
      [2, 4, 6, 9],
    ],
    [
      [0, 1, 4, 8],
      [0, 2, 4, 6],
      [0, 1, 5, 7],
    ],
  ];

  let cells = $state<Cell[]>([]);
  let levelOps = $state<('+' | '-')[]>(['+', '+', '+']);
  let phase = $state<'playing' | 'done'>('playing');
  let selectedIdx = $state<number | null>(null);
  let inputVal = $state('');

  function generate() {
    phase = 'playing';

    const result = generatePyramid(kind, maxNum, noDuplicates);
    const [T, M1, M2, S1, S2, S3, A, B, C, D] = result.values;
    levelOps = result.ops as ('+' | '-')[];

    const opts = GIVEN_OPTIONS[Math.min(difficulty, GIVEN_OPTIONS.length - 1)];
    const picked = opts[Math.floor(Math.random() * opts.length)];
    const givenIdx = new Set(picked);
    const newCells = [T, M1, M2, S1, S2, S3, A, B, C, D].map((value, i) => ({
      value,
      given: givenIdx.has(i),
      input: '',
      status: 'idle' as const,
    }));
    cells = newCells;

    inputVal = '';
    selectedIdx = (FILL_ORDER as ReadonlyArray<number>).find((i) => !newCells[i].given) ?? null;
  }

  // Regenerate when the settings change (replaced by synchronous init in plan step 1.6).
  /* eslint-disable @typescript-eslint/no-unused-expressions -- reads are dependency tracking */
  $effect(() => {
    kind;
    maxNum;
    difficulty;
    noDuplicates;
    untrack(generate);
  });
  /* eslint-enable @typescript-eslint/no-unused-expressions */

  function selectCell(i: number) {
    const cell = cells[i];
    if (!cell || cell.given || cell.status === 'correct') return;
    selectedIdx = i;
    inputVal = cell.input;
  }

  function pressNum(n: number) {
    if (selectedIdx === null || phase !== 'playing') return;
    const cell = cells[selectedIdx];
    if (!cell) return;
    // Replace on first digit if user hasn't started editing since selecting the cell
    if (cell.input !== '' && inputVal === cell.input) {
      inputVal = String(n);
      if (cell.status === 'wrong') {
        cells = cells.map((c, idx) =>
          idx === selectedIdx ? { ...c, status: 'idle' as const } : c,
        );
      }
      return;
    }
    if ((inputVal + String(n)).length <= 2) inputVal += String(n);
  }

  function pressBack() {
    if (selectedIdx === null || phase !== 'playing') return;
    inputVal = '';
    const updated = cells.map((c, idx) =>
      idx === selectedIdx ? { ...c, input: '', status: 'idle' as const } : c,
    );
    cells = updated;
  }

  function pressConfirm() {
    if (selectedIdx === null || !inputVal || phase !== 'playing') return;
    const i = selectedIdx;

    const updated = cells.map((c, idx) => (idx === i ? { ...c, input: inputVal } : c));
    cells = updated;

    const pos = (FILL_ORDER as ReadonlyArray<number>).indexOf(i);
    let next: number | null = null;

    const hasEmpty = updated.some((c) => !c.given && c.input === '');
    if (hasEmpty) {
      // Initial fill: backward-first to next empty cell
      for (let k = pos - 1; k >= 0; k--) {
        const idx = FILL_ORDER[k];
        if (!updated[idx].given && updated[idx].input === '') {
          next = idx;
          break;
        }
      }
      if (next === null) {
        for (let k = pos + 1; k < FILL_ORDER.length; k++) {
          const idx = FILL_ORDER[k];
          if (!updated[idx].given && updated[idx].input === '') {
            next = idx;
            break;
          }
        }
      }
    } else {
      // Correction mode: backward-first to next wrong cell
      for (let k = pos - 1; k >= 0; k--) {
        const idx = FILL_ORDER[k];
        if (!updated[idx].given && updated[idx].status === 'wrong') {
          next = idx;
          break;
        }
      }
      if (next === null) {
        for (let k = pos + 1; k < FILL_ORDER.length; k++) {
          const idx = FILL_ORDER[k];
          if (!updated[idx].given && updated[idx].status === 'wrong') {
            next = idx;
            break;
          }
        }
      }
    }

    selectedIdx = next;
    inputVal = next !== null ? updated[next].input : '';
  }

  function checkAll() {
    const updated = cells.map((c) => {
      if (c.given || c.input === '') return c;
      const n = parseInt(c.input, 10);
      const ok = !isNaN(n) && n === c.value;
      return { ...c, status: ok ? ('correct' as const) : ('wrong' as const) };
    });
    cells = updated;

    if (updated.every((c) => c.given || c.status === 'correct')) {
      phase = 'done';
      selectedIdx = null;
      inputVal = '';
      return;
    }

    // Auto-select first wrong cell, showing its existing (wrong) input
    const firstWrong =
      (FILL_ORDER as ReadonlyArray<number>).find((i) => updated[i].status === 'wrong') ?? null;
    selectedIdx = firstWrong;
    inputVal = firstWrong !== null ? updated[firstWrong].input : '';
  }

  const allFilled = $derived(cells.length > 0 && cells.every((c) => c.given || c.input !== ''));
  const canCheck = $derived(allFilled && !cells.some((c) => c.status === 'wrong'));

  function handleKey(e: KeyboardEvent) {
    if (phase !== 'playing') return;
    if (e.key >= '0' && e.key <= '9') {
      pressNum(+e.key);
      e.preventDefault();
    } else if (e.key === 'Backspace') {
      pressBack();
      e.preventDefault();
    } else if (e.key === 'Enter') {
      pressConfirm();
      e.preventDefault();
    }
  }

  const hint = $derived(
    kind === 'addition'
      ? 'Každé číslo = součet dvou čísel pod ním.'
      : kind === 'subtraction'
        ? 'Každé číslo = rozdíl dvou čísel pod ním.'
        : 'Každé číslo = součet nebo rozdíl dvou čísel pod ním.',
  );
</script>

<svelte:window onkeydown={handleKey} />

<p class="hint">{hint}</p>

<div class="pyramid">
  {#each ROWS as row, ri}
    <div class="pyramid-row">
      {#if ri > 0}<span class="row-sign">{levelOps[3 - ri] === '+' ? '+' : '−'}</span>{/if}
      {#each row as i}
        {@const cell = cells[i]}
        {#if cell}
          {#if cell.given}
            <div class="cell given">
              <span class="cell-num">{cell.value}</span>
            </div>
          {:else}
            <button
              class="cell"
              data-testid="pyramid-cell"
              data-answer={cell.value}
              class:correct={cell.status === 'correct'}
              class:wrong={cell.status === 'wrong'}
              class:selected={selectedIdx === i}
              onclick={() => selectCell(i)}
            >
              <span class="cell-num">
                {selectedIdx === i ? inputVal || '?' : cell.input || '?'}
              </span>
            </button>
          {/if}
        {/if}
      {/each}
    </div>
  {/each}
</div>

{#if phase === 'done'}
  <div class="done" data-testid="done-screen">
    <div class="done-emoji">🎉</div>
    <h2>Výborně!</h2>
    <p>Pyramida je správně!</p>
  </div>
{/if}

{#if phase === 'playing'}
  <button class="btn-check" data-testid="pyramid-check" onclick={checkAll} disabled={!canCheck}>
    ✓ Vyhodnotit
  </button>
  <div class="numpad">
    {#each [7, 8, 9, 4, 5, 6, 1, 2, 3] as n}
      <button
        class="npbtn"
        data-testid="numpad-{n}"
        onclick={() => pressNum(n)}
        disabled={selectedIdx === null}
      >
        {n}
      </button>
    {/each}
    <button
      class="npbtn back"
      data-testid="numpad-back"
      onclick={pressBack}
      disabled={selectedIdx === null}
    >
      ⌫
    </button>
    <button
      class="npbtn"
      data-testid="numpad-0"
      onclick={() => pressNum(0)}
      disabled={selectedIdx === null}
    >
      0
    </button>
    <button
      class="npbtn confirm"
      data-testid="numpad-confirm"
      onclick={pressConfirm}
      disabled={selectedIdx === null || !inputVal}
    >
      ✓
    </button>
  </div>
{/if}

{#if phase === 'done'}
  <div class="btn-row">
    <button class="btn-action restart" data-testid="done-restart" onclick={generate}>
      🔄 Nová pyramida
    </button>
    <button
      class="btn-action home"
      data-testid="done-home"
      onclick={() => goto(mathUrl('pyramids'))}
    >
      📋 Výběr
    </button>
  </div>
{/if}

<style>
  .hint {
    font-family: 'Nunito', sans-serif;
    font-size: 0.9rem;
    color: var(--text-light);
    text-align: center;
    margin-bottom: 16px;
  }

  .pyramid {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    margin-bottom: 20px;
  }

  .pyramid-row {
    display: flex;
    gap: 6px;
    position: relative;
    align-items: center;
  }

  .row-sign {
    position: absolute;
    right: calc(100% + 10px);
    font-family: 'Baloo 2', sans-serif;
    font-size: 1.4rem;
    font-weight: 700;
    color: var(--text-light);
    user-select: none;
  }

  .cell {
    width: 64px;
    height: 64px;
    border-radius: 12px;
    background: var(--card);
    border: 3px solid var(--border);
    display: flex;
    align-items: center;
    justify-content: center;
    transition:
      border-color 0.15s,
      background 0.15s;
    font-family: inherit;
    padding: 0;
    cursor: pointer;
  }

  .cell.given {
    border-color: var(--text-light);
    background: rgba(128, 128, 128, 0.07);
    cursor: default;
  }

  .cell:not(.given):not(.correct):hover:not(.selected) {
    border-color: var(--blue);
  }

  .cell.correct {
    background: var(--correct-bg);
    border-color: var(--green);
    cursor: default;
  }

  .cell.wrong {
    background: var(--wrong-bg);
    border-color: var(--primary);
  }

  .cell.selected {
    border-color: var(--blue);
    background: rgba(96, 165, 250, 0.12);
  }

  .cell.selected.wrong {
    background: var(--wrong-bg);
  }

  .cell-num {
    font-family: 'Baloo 2', sans-serif;
    font-size: 1.5rem;
    font-weight: 700;
    color: var(--text);
    pointer-events: none;
  }

  /* Number pad */
  .numpad {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 10px;
    width: 100%;
    max-width: 280px;
    margin: 0 auto;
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

  .npbtn:hover:not(:disabled) {
    background: var(--hover-bg);
    transform: translateY(-2px);
  }
  .npbtn:active:not(:disabled) {
    transform: scale(0.93);
  }

  .npbtn:disabled {
    opacity: 0.35;
    cursor: not-allowed;
  }

  .npbtn.back {
    background: #fff1f1;
    color: var(--primary);
    border-color: #fecaca;
    font-size: 1.4rem;
  }

  .npbtn.back:disabled {
    background: #fff1f1;
  }

  .npbtn.confirm {
    background: linear-gradient(135deg, #5ba88a, #34d399);
    color: white;
    border-color: transparent;
    font-size: 1.6rem;
  }

  .npbtn.confirm:disabled {
    opacity: 0.35;
    cursor: not-allowed;
  }

  /* Done screen */
  .done {
    text-align: center;
    margin-bottom: 16px;
  }

  .done-emoji {
    font-size: 3rem;
  }

  .done h2 {
    font-family: 'Baloo 2', sans-serif;
    font-size: 1.8rem;
    color: var(--text);
    margin: 4px 0;
  }

  .done p {
    color: var(--text-light);
  }

  .btn-row {
    display: flex;
    gap: 12px;
    justify-content: center;
    flex-wrap: wrap;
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

  .btn-check {
    width: 100%;
    max-width: 280px;
    margin: 0 auto 8px;
    display: block;
    padding: 14px 0;
    border: none;
    border-radius: 50px;
    font-family: 'Baloo 2', sans-serif;
    font-size: 1.1rem;
    font-weight: 700;
    color: white;
    background: linear-gradient(135deg, #34d399, #10b981);
    box-shadow: 0 4px 16px rgba(52, 211, 153, 0.3);
    cursor: pointer;
    transition: all 0.2s;
  }

  .btn-check:not(:disabled):hover {
    transform: translateY(-2px);
    box-shadow: 0 6px 20px rgba(52, 211, 153, 0.4);
  }
  .btn-check:not(:disabled):active {
    transform: scale(0.96);
  }
  .btn-check:disabled {
    opacity: 0.4;
    cursor: not-allowed;
  }

  @media (max-width: 400px) {
    .cell {
      width: 56px;
      height: 56px;
    }
    .cell-num {
      font-size: 1.3rem;
    }
    .npbtn {
      height: 56px;
      font-size: 1.4rem;
    }
    .numpad {
      max-width: 240px;
      gap: 8px;
    }
  }
</style>

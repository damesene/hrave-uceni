<script lang="ts">
  import { goto } from '$app/navigation';
  import { mathUrl } from '$lib/stores/math';

  type PyrType = 'addition' | 'subtraction';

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

  // 10 cells, indices:
  // Row 0: 0=T
  // Row 1: 1=M1, 2=M2
  // Row 2: 3=S1, 4=S2, 5=S3
  // Row 3: 6=A,  7=B,  8=C,  9=D
  //
  // Addition:    upper = left + right
  // Subtraction: upper = left − right  (left ≥ right guaranteed, no negatives)
  //
  // Given-cell sets are identical for both kinds — each set is uniquely solvable
  // for addition (by subtraction of knowns) and for subtraction (by inverse ops).
  const GIVEN_OPTIONS: ReadonlyArray<ReadonlyArray<readonly number[]>> = [
    [[6,7,8,9]],                                          // 0: bottom only
    [[3,7,8,9], [6,7,8,5]],                               // 1: 1 from row 2
    [[3,7,8,5], [3,4,8,9], [6,7,4,5]],                    // 2: 2 from row 2
    [[3,4,5,6], [3,4,5,7], [3,4,5,8], [3,4,5,9]],         // 3: full row 2 + anchor
    [[1,5,7,8], [2,3,7,8], [1,3,8,9], [2,4,6,9]],         // 4: includes row 1
    [[0,1,4,8], [0,2,4,6], [0,1,5,7]],                    // 5: includes row 0
  ];

  const ROWS = [[0], [1, 2], [3, 4, 5], [6, 7, 8, 9]] as const;

  let cells = $state<Cell[]>([]);
  let phase = $state<'playing' | 'done'>('playing');

  function rand(n: number): number { return Math.floor(Math.random() * (n + 1)); }

  function hasDuplicateLow(a: number, b: number, c: number, d: number): boolean {
    const base = [a, b, c, d];
    return [0, 1].some(v => base.filter(x => x === v).length > 1);
  }

  function generate() {
    phase = 'playing';

    let A = 0, B = 0, C = 0, D = 0;
    let S1 = 0, S2 = 0, S3 = 0, M1 = 0, M2 = 0, T = 0;
    let tries = 0;

    if (kind === 'addition') {
      // Top-down: pick T in the upper half of maxNum, then split down.
      // This naturally produces large values and varied distributions.
      let valid = false;
      do {
        T = Math.max(1, Math.floor(maxNum * 0.4) + rand(Math.ceil(maxNum * 0.6)));
        T = Math.min(T, maxNum);
        M2 = rand(T); M1 = T - M2;
        S2 = rand(Math.min(M1, M2));
        S1 = M1 - S2; S3 = M2 - S2;
        const Bmin = Math.max(0, S2 - S3);
        const Bmax = Math.min(S1, S2);
        if (Bmin <= Bmax) {
          B = Bmin + rand(Bmax - Bmin);
          A = S1 - B; C = S2 - B; D = S3 - C;
          valid = true;
          if (noDuplicates && valid) valid = !hasDuplicateLow(A, B, C, D);
        }
        tries++;
      } while (!valid && tries < 300);

    } else {
      // Subtraction: build bottom row top-down so left ≥ right everywhere.
      // A (largest) = D + S3 + S2 + S1. Split A into 4 parts via sorted random cuts
      // so D,S3,S2,S1 ≥ 0 and A ≤ maxNum. Reject when M-row or T goes negative.
      let valid = false;
      do {
        const Aval = Math.max(4, Math.floor(maxNum * 0.4) + rand(Math.ceil(maxNum * 0.6)));
        const cuts = [rand(Aval), rand(Aval), rand(Aval)].sort((a, b) => a - b);
        D = cuts[0]; S3 = cuts[1] - cuts[0]; S2 = cuts[2] - cuts[1]; S1 = Aval - cuts[2];
        C = D + S3; B = C + S2; A = B + S1;
        M1 = S1 - S2; M2 = S2 - S3; T = M1 - M2;
        valid = M1 >= 0 && M2 >= 0 && T >= 0 && A !== D;
        if (valid && noDuplicates) valid = !hasDuplicateLow(A, B, C, D);
        tries++;
      } while (!valid && tries < 300);
    }

    const opts = GIVEN_OPTIONS[Math.min(difficulty, GIVEN_OPTIONS.length - 1)];
    const picked = opts[Math.floor(Math.random() * opts.length)];
    const givenIdx = new Set(picked);
    cells = [T, M1, M2, S1, S2, S3, A, B, C, D].map((value, i) => ({
      value, given: givenIdx.has(i), input: '', status: 'idle' as const,
    }));
  }

  $effect(() => { kind; maxNum; difficulty; noDuplicates; generate(); });

  function handleInput(i: number, val: string) {
    const n = parseInt(val, 10);
    const safe = isNaN(n) ? '' : String(Math.max(0, n));
    cells[i] = { ...cells[i], input: safe, status: 'idle' };
  }

  function checkAll() {
    let allOk = true;
    cells = cells.map(c => {
      if (c.given) return c;
      const n = parseInt(c.input, 10);
      const ok = !isNaN(n) && n === c.value;
      if (!ok) allOk = false;
      return { ...c, status: ok ? 'correct' as const : 'wrong' as const };
    });
    if (allOk) phase = 'done';
  }

  const hint = $derived(
    kind === 'addition'
      ? 'Každé číslo = součet dvou čísel pod ním. Doplň prázdná políčka!'
      : 'Každé číslo = rozdíl dvou čísel pod ním. Doplň prázdná políčka!'
  );
</script>

<p class="hint">{hint}</p>

<div class="pyramid">
  {#each ROWS as row, ri}
    <div class="pyramid-row">
      {#if ri > 0}<span class="row-sign">{kind === 'addition' ? '+' : '−'}</span>{/if}
      {#each row as i}
        {@const cell = cells[i]}
        {#if cell}
          <div
            class="cell"
            class:given={cell.given}
            class:correct={cell.status === 'correct'}
            class:wrong={cell.status === 'wrong'}
          >
            {#if cell.given}
              <span class="cell-num">{cell.value}</span>
            {:else}
              <input
                class="cell-input"
                type="number"
                inputmode="numeric"
                min="0"
                placeholder="?"
                value={cell.input}
                oninput={(e) => handleInput(i, (e.target as HTMLInputElement).value)}
                onkeydown={(e) => { if (e.key === 'Enter') checkAll(); }}
              />
            {/if}
          </div>
        {/if}
      {/each}
    </div>
  {/each}
</div>

{#if phase === 'done'}
  <div class="done">
    <div class="done-emoji">🎉</div>
    <h2>Výborně!</h2>
    <p>Pyramida je správně!</p>
  </div>
{/if}

<div class="btn-row">
  {#if phase === 'playing'}
    <button class="btn-primary" onclick={checkAll}>✓ Zkontrolovat</button>
  {/if}
  {#if phase === 'done'}
    <button class="btn-secondary" onclick={() => goto(mathUrl('pyramids'))}>⬅ Výběr typu</button>
  {/if}
</div>

<style>
  .hint {
    font-family: 'Nunito', sans-serif;
    font-size: 0.9rem;
    color: var(--text-light);
    text-align: center;
    margin-bottom: 24px;
  }

  .pyramid {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    margin-bottom: 28px;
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
    transition: border-color 0.2s, background 0.2s;
  }

  .cell.given {
    border-color: var(--text-light);
    background: rgba(128, 128, 128, 0.07);
  }

  .cell.correct {
    background: var(--correct-bg);
    border-color: var(--green);
  }

  .cell.wrong {
    background: var(--wrong-bg);
    border-color: var(--primary);
  }

  .cell-num {
    font-family: 'Baloo 2', sans-serif;
    font-size: 1.5rem;
    font-weight: 700;
    color: var(--text);
  }

  .cell-input {
    width: 100%;
    height: 100%;
    border: none;
    background: transparent;
    text-align: center;
    font-family: 'Baloo 2', sans-serif;
    font-size: 1.5rem;
    font-weight: 700;
    color: var(--text);
    outline: none;
    padding: 0;
  }

  .cell-input::-webkit-outer-spin-button,
  .cell-input::-webkit-inner-spin-button { -webkit-appearance: none; }
  .cell-input[type=number] { -moz-appearance: textfield; appearance: textfield; }

  .done {
    text-align: center;
    margin-bottom: 20px;
  }

  .done-emoji { font-size: 3rem; }

  .done h2 {
    font-family: 'Baloo 2', sans-serif;
    font-size: 1.8rem;
    color: var(--text);
    margin: 4px 0;
  }

  .done p { color: var(--text-light); }

  .btn-row {
    display: flex;
    gap: 10px;
    justify-content: center;
    flex-wrap: wrap;
  }

  .btn-primary {
    padding: 14px 28px;
    border: none;
    border-radius: 50px;
    font-family: 'Baloo 2', sans-serif;
    font-size: 1.1rem;
    font-weight: 600;
    color: white;
    cursor: pointer;
    transition: all 0.2s;
    background: linear-gradient(135deg, #34D399, #10B981);
    box-shadow: 0 4px 16px rgba(52, 211, 153, 0.3);
  }

  .btn-primary:hover  { transform: translateY(-2px); }
  .btn-primary:active { transform: scale(0.96); }

  .btn-secondary {
    padding: 14px 28px;
    border: 2px solid var(--border);
    border-radius: 50px;
    font-family: 'Baloo 2', sans-serif;
    font-size: 1.1rem;
    font-weight: 600;
    color: var(--text);
    cursor: pointer;
    transition: all 0.2s;
    background: var(--card);
  }

  .btn-secondary:hover  { border-color: var(--blue); color: var(--blue); }
  .btn-secondary:active { transform: scale(0.96); }

  @media (max-width: 400px) {
    .cell { width: 56px; height: 56px; }
    .cell-num, .cell-input { font-size: 1.3rem; }
  }
</style>

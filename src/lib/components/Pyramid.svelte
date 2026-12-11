<script lang="ts">
  import { gameKey } from '#lib/utils.js';
  import {
    checkCells,
    firstOpenCell,
    firstWrongCell,
    generatePyramid,
    givenCells,
    isSolved,
    nextCell,
    pyramidCells,
    type Op,
    type PyramidCell,
    type PyrType,
  } from '#lib/games/math/pyramid.js';
  import { answerDigits } from '#lib/games/math/arithmetic.js';
  import { playEffect } from '#lib/audio/effects.js';
  import { destroySignal, sequence } from '#lib/lifecycle.js';
  import GameDoneButtons from './GameDoneButtons.svelte';
  import NumPad from './NumPad.svelte';
  import PyramidBoard from './PyramidBoard.svelte';

  interface Props {
    /** Leave the game; the route page navigates to the section menu. */
    onexit: () => void;
    kind: PyrType;
    maxNum: number;
    difficulty: number;
    noDuplicates: boolean;
  }

  let { kind, maxNum, difficulty, noDuplicates, onexit }: Props = $props();

  let cells = $state<PyramidCell[]>([]);
  let levelOps = $state<Op[]>([]);
  let phase = $state<'playing' | 'done'>('playing');
  let selectedIdx = $state<number | null>(null);
  let inputVal = $state('');

  const destroyed = destroySignal();
  /** The check's sound; a new pyramid stops it. */
  const effects = sequence(destroyed);

  /** A new pyramid (at the start and for "Nová pyramida"). */
  function generate() {
    effects.stop();
    phase = 'playing';
    const result = generatePyramid(kind, maxNum, noDuplicates);
    levelOps = result.ops;
    cells = pyramidCells(result.values, givenCells(difficulty));
    inputVal = '';
    selectedIdx = firstOpenCell(cells);
  }

  // Starts once per mount; the route remounts the game with {#key} (plan 4.4).
  generate();

  /** Selects cell `i` and shows its confirmed input. */
  function select(i: number | null) {
    selectedIdx = i;
    inputVal = i !== null ? cells[i].input : '';
  }

  function selectCell(i: number) {
    const cell = cells[i];
    if (cell.given || cell.status === 'correct') return;
    select(i);
  }

  /** Every cell is at most maxNum. */
  const digits = $derived(answerDigits(maxNum));

  function pressNum(n: number) {
    if (selectedIdx === null || phase !== 'playing') return;
    const cell = cells[selectedIdx];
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
    if ((inputVal + String(n)).length <= digits) inputVal += String(n);
  }

  function pressBack() {
    if (selectedIdx === null || phase !== 'playing') return;
    inputVal = '';
    cells = cells.map((c, idx) =>
      idx === selectedIdx ? { ...c, input: '', status: 'idle' as const } : c,
    );
  }

  function pressConfirm() {
    if (selectedIdx === null || !inputVal || phase !== 'playing') return;
    const i = selectedIdx;
    cells = cells.map((c, idx) => (idx === i ? { ...c, input: inputVal } : c));
    select(nextCell(cells, i));
  }

  /** Solved: the done panel and its fanfare (it says "all right" too); else the wrong sound. */
  function checkAll() {
    cells = checkCells(cells);
    if (isSolved(cells)) {
      phase = 'done';
      select(null);
      void playEffect('finish', effects.start());
      return;
    }
    void playEffect('wrong', effects.start());
    // Auto-select first wrong cell, showing its existing (wrong) input
    select(firstWrongCell(cells));
  }

  const allFilled = $derived(cells.every((c) => c.given || c.input !== ''));
  const canCheck = $derived(allFilled && !cells.some((c) => c.status === 'wrong'));

  let gameEl = $state<HTMLElement>();

  function handleKey(e: KeyboardEvent) {
    if (phase !== 'playing' || !gameKey(e, gameEl)) return;
    // Keys act only on a selected cell; otherwise they stay with the focused
    // control (Tab to "Vyhodnotit", then Enter, once every cell is filled).
    if (selectedIdx === null) return;
    if (e.key >= '0' && e.key <= '9') pressNum(+e.key);
    else if (e.key === 'Backspace') pressBack();
    else if (e.key === 'Enter' && inputVal) pressConfirm();
    else return;
    // The key is the game's: a focused button is not clicked as well.
    e.preventDefault();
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

<!-- A box for the key handler only (gameKey): display: contents keeps the layout. -->
<div class="game" bind:this={gameEl}>
  <p class="hint">{hint}</p>

  <PyramidBoard {cells} ops={levelOps} {selectedIdx} {inputVal} onselect={selectCell} />

  {#if phase === 'done'}
    <div class="done" data-testid="done-screen">
      <div class="done-emoji">🎉</div>
      <h2>Výborně!</h2>
      <p>Pyramida je správně!</p>
    </div>
    <GameDoneButtons
      restartLabel="🔄 Nová pyramida"
      exitLabel="📋 Výběr"
      onrestart={generate}
      {onexit}
    />
  {:else}
    <button class="btn-check" data-testid="pyramid-check" onclick={checkAll} disabled={!canCheck}>
      ✓ Vyhodnotit
    </button>
    <NumPad
      disabled={selectedIdx === null}
      canConfirm={!!inputVal}
      ondigit={pressNum}
      onclear={pressBack}
      onconfirm={pressConfirm}
    />
  {/if}
</div>

<style>
  .game {
    display: contents;
  }

  .hint {
    font-family: 'Nunito', sans-serif;
    font-size: 0.9rem;
    color: var(--text-light);
    text-align: center;
    margin-bottom: 16px;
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
</style>

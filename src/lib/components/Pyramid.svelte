<script lang="ts">
  import { gameKeys } from '#lib/keys.js';
  import { onDestroy, onMount } from 'svelte';
  import { timer } from '#lib/state/timer.svelte.js';
  import { mathItem } from '#lib/progress/items.js';
  import { gameRecorder } from '#lib/state/recorder.js';
  import {
    cellFact,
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
  import GameDone from './GameDone.svelte';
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
  /** Each cell as its fact and the result, for a logged-in child (no-op otherwise). */
  // svelte-ignore state_referenced_locally
  const record = gameRecorder('math:pyramids', kind);
  /** Each open cell's first check: right or not (the result counts first tries). */
  let firstChecks: (boolean | undefined)[] = [];

  /** A new pyramid (at the start and for "Nová pyramida"). */
  function generate() {
    effects.stop();
    phase = 'playing';
    const result = generatePyramid(kind, maxNum, noDuplicates);
    levelOps = result.ops;
    cells = pyramidCells(result.values, givenCells(difficulty));
    inputVal = '';
    selectedIdx = firstOpenCell(cells);
    firstChecks = [];
  }

  // Starts once per mount; the route remounts the game with {#key} (plan 4.4).
  generate();
  onMount(() => timer.start());
  onDestroy(() => timer.hide());

  /** "Nová pyramida": a new board and a new time. */
  function newPyramid() {
    generate();
    timer.start();
  }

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

  /** Solved: the done screen (it plays the fanfare); else the wrong sound. */
  function checkAll() {
    cells = checkCells(cells);
    const values = cells.map((c) => c.value);
    cells.forEach((c, i) => {
      if (c.given || c.status === 'idle' || firstChecks[i] !== undefined) return;
      const right = c.status === 'correct';
      firstChecks[i] = right;
      const fact = cellFact(values, levelOps, i);
      record.recordAnswer(mathItem(fact.a, fact.op, fact.b), right, i, c.value);
    });
    if (isSolved(cells)) {
      effects.stop();
      phase = 'done';
      timer.stop();
      const checked = firstChecks.filter((r) => r !== undefined);
      record.recordGame({
        correct: checked.filter(Boolean).length,
        total: checked.length,
        mode: 'score',
      });
      select(null);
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
    // Keys act only on a selected cell; otherwise they stay with the focused
    // control (Tab to "Zkontrolovat", then Enter, once every cell is filled).
    gameKeys(e, gameEl, {
      active: phase === 'playing' && selectedIdx !== null,
      digit: pressNum,
      clear: pressBack,
      confirm: inputVal ? pressConfirm : undefined,
      enterFrom: 'game',
    });
  }

  const hint = $derived(
    kind === 'addition'
      ? 'Každé číslo = součet dvou čísel pod ním.'
      : kind === 'subtraction'
        ? 'Každé číslo = rozdíl dvou čísel pod ním.'
        : 'Každé číslo = součet nebo rozdíl dvou čísel pod ním: znaménko vlevo od řádku říká, které.',
  );
</script>

<svelte:window onkeydown={handleKey} />

<!-- A box for the key handler only (gameKeys): display: contents keeps the layout. -->
<div class="game" bind:this={gameEl}>
  <p class="hint">{hint}</p>

  <PyramidBoard
    {cells}
    ops={levelOps}
    signs={kind === 'mixed'}
    {selectedIdx}
    {inputVal}
    onselect={selectCell}
  />

  {#if phase === 'done'}
    <GameDone
      summary={{ medal: '🏆', title: 'Výborně!', text: 'Pyramida je správně!' }}
      restartLabel="🔄 Nová pyramida"
      exitLabel="📋 Výběr her"
      onrestart={newPyramid}
      {onexit}
    />
  {:else}
    <NumPad
      disabled={selectedIdx === null}
      canConfirm={!!inputVal}
      ondigit={pressNum}
      onclear={pressBack}
      onconfirm={pressConfirm}
      confirmLabel="OK"
      confirmName="Zapsat"
    />
    <button
      class="btn btn-primary btn-check"
      data-testid="pyramid-check"
      onclick={checkAll}
      disabled={!canCheck}
    >
      🔍 Zkontrolovat
    </button>
  {/if}
</div>

<style>
  /* Pyramid, keypad and the check under it fit the screen without scrolling (e2e: 360 × 740, 1280 × 800). */
  .game {
    display: contents;
    --key-height: 52px;
    --key-gap: 8px;
  }

  .hint {
    font-family: var(--font-body);
    font-size: 0.9rem;
    line-height: 1.3;
    color: var(--text-light);
    text-align: center;
    margin-bottom: 10px;
  }

  /* Under the keypad: the last step, after the cells are written. */
  .btn-check {
    display: flex;
    width: 100%;
    max-width: 280px;
    margin: 12px auto 0;
  }

  @media (max-width: 400px) {
    .game {
      --key-height: 48px;
      --key-gap: 6px;
    }
  }
  @media (min-height: 900px) {
    .game {
      --key-height: 60px;
    }
  }
</style>

<script lang="ts">
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import { mathUrl } from '#lib/stores/math.js';
  import type {
    CauldronIngredient,
    CauldronRecipe as CauldronRecipeData,
    CauldronCustomer as CauldronCustomerData,
  } from '#lib/data/cauldron.js';
  import CauldronPot from './CauldronPot.svelte';
  import CauldronCustomer from './CauldronCustomer.svelte';
  import CauldronRecipe from './CauldronRecipe.svelte';
  import CauldronWeighing from './CauldronWeighing.svelte';

  interface Props {
    maxNum: number;
    count: number;
    ingFilter: 0 | 2 | 3 | 4;
  }
  let { maxNum, count, ingFilter }: Props = $props();

  let ingredients: CauldronIngredient[] = [];
  let recipes: CauldronRecipeData[] = [];
  let customers: CauldronCustomerData[] = [];

  interface IngRow {
    name: string;
    emoji: string;
    color: string;
    amount: number | null;
  }
  interface Round {
    recipeName: string;
    customerName: string;
    customerLine: string;
    customerEmoji: string;
    total: number;
    ingredients: IngRow[];
    correctAnswer: number;
    unknownIdx: number;
  }

  let round = $state(0);
  let score = $state(0);
  let measuredAmount = $state(0);
  let phase = $state<'intro' | 'playing' | 'brewing' | 'feedback' | 'done'>('intro');
  let kind = $state<'perfect' | 'weak' | 'explosion'>('perfect');
  let cur = $state<Round | null>(null);

  let introDropsCompleted = $state(0);
  let droppingEmoji = $state<string | null>(null);
  let dropAnimKey = $state(0);
  let floatingEmojis = $state<(string | null)[]>([]);
  let attemptedWrong = $state(false);

  let usedTemplates = new Set<string>();

  function startIntro() {
    if (!cur) return;
    phase = 'intro';
    introDropsCompleted = 0;
    droppingEmoji = null;
    floatingEmojis = cur.ingredients.map(() => null);
    measuredAmount = 0;
    attemptedWrong = false;

    const knownIndices: number[] = [];
    cur.ingredients.forEach((_, idx) => {
      if (idx !== cur!.unknownIdx) knownIndices.push(idx);
    });

    let step = 0;
    function dropNext() {
      if (step >= knownIndices.length) {
        droppingEmoji = null;
        phase = 'playing';
        return;
      }
      const idx = knownIndices[step];
      const ing = cur!.ingredients[idx];
      droppingEmoji = ing.emoji;
      dropAnimKey++;
      setTimeout(() => {
        introDropsCompleted = step + 1;
        const next = [...floatingEmojis];
        next[idx] = ing.emoji;
        floatingEmojis = next;
        step++;
        setTimeout(dropNext, 320);
      }, 520);
    }
    setTimeout(dropNext, 400);
  }

  function genRound(): Round {
    const available = recipes.filter((r) => ingFilter === 0 || r.ings.length === ingFilter);
    const recipe = available[Math.floor(Math.random() * available.length)];
    const ingCount = recipe.ings.length;
    const picked = recipe.ings.map((id) => ingredients.find((i) => i.id === id)!);

    const minTotal = ingCount + 1;
    const total = minTotal + Math.floor(Math.random() * (maxNum - minTotal));

    const amounts = new Array<number>(ingCount).fill(1);
    let pool = total - ingCount;
    for (let i = 0; i < ingCount - 1 && pool > 0; i++) {
      const give = Math.floor(Math.random() * (pool + 1));
      amounts[i] += give;
      pool -= give;
    }
    amounts[ingCount - 1] += pool;

    for (let i = amounts.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [amounts[i], amounts[j]] = [amounts[j], amounts[i]];
    }

    const unknownIdx = Math.floor(Math.random() * ingCount);
    const ingRows: IngRow[] = picked.map((ing, i) => ({
      ...ing,
      amount: i === unknownIdx ? null : amounts[i],
    }));

    const availableCustomers = customers.filter((c) =>
      c.templates.some((t) => !usedTemplates.has(t)),
    );
    const customerPool = availableCustomers.length > 0 ? availableCustomers : customers;
    const cust = customerPool[Math.floor(Math.random() * customerPool.length)];

    const unused = cust.templates.filter((t) => !usedTemplates.has(t));
    const templatePool = unused.length > 0 ? unused : cust.templates;
    const template = templatePool[Math.floor(Math.random() * templatePool.length)];
    usedTemplates.add(template);

    return {
      recipeName: recipe.name,
      customerName: cust.name,
      customerLine: template.replace('{potion}', recipe.name),
      customerEmoji: cust.emoji,
      total,
      ingredients: ingRows,
      correctAnswer: amounts[unknownIdx],
      unknownIdx,
    };
  }

  function addAmount(n: number) {
    if (phase !== 'intro' && phase !== 'playing') return;
    measuredAmount = Math.min(measuredAmount + n, maxNum);
  }

  function clearAmount() {
    if (phase !== 'intro' && phase !== 'playing') return;
    measuredAmount = 0;
  }

  function brew() {
    if (phase !== 'playing' || measuredAmount === 0 || !cur) return;
    phase = 'brewing';
    droppingEmoji = cur.ingredients[cur.unknownIdx].emoji;
    dropAnimKey++;
    setTimeout(() => {
      const ui = cur!.unknownIdx;
      const next = [...floatingEmojis];
      next[ui] = cur!.ingredients[ui].emoji;
      floatingEmojis = next;
      const diff = Math.abs(measuredAmount - cur!.correctAnswer);
      kind = diff === 0 ? 'perfect' : diff <= 2 ? 'weak' : 'explosion';
      phase = 'feedback';
      if (kind === 'perfect') {
        if (!attemptedWrong) score++;
        setTimeout(() => {
          round++;
          if (round >= count) {
            phase = 'done';
            return;
          }
          cur = genRound();
          startIntro();
        }, 1600);
      } else {
        attemptedWrong = true;
        setTimeout(() => {
          const reset = [...floatingEmojis];
          reset[ui] = null;
          floatingEmojis = reset;
          measuredAmount = 0;
          phase = 'playing';
        }, 2200);
      }
    }, 500);
  }

  function restart() {
    round = 0;
    score = 0;
    measuredAmount = 0;
    usedTemplates.clear();
    cur = genRound();
    startIntro();
  }

  function handleKey(e: KeyboardEvent) {
    if (e.key === 'Enter') brew();
  }

  onMount(async () => {
    const res = await fetch('/cauldron.json');
    const data = await res.json();
    ingredients = data.ingredients;
    recipes = data.recipes;
    customers = data.customers;
    cur = genRound();
    startIntro();
  });

  // Color mixing for the cauldron liquid. WATER_COLOR is pre-blended with the
  // dark cauldron interior (#14121e at 40%) so the opaque result looks like
  // semi-transparent light water sitting in a dark vessel.
  const WATER_COLOR = '#7891a4';

  function hexToRgb(hex: string): [number, number, number] {
    return [
      parseInt(hex.slice(1, 3), 16),
      parseInt(hex.slice(3, 5), 16),
      parseInt(hex.slice(5, 7), 16),
    ];
  }

  function mixColors(hexColors: string[]): string {
    const rgbs = hexColors.map(hexToRgb);
    const sum = rgbs.reduce(
      (acc, [r, g, b]) => [acc[0] + r, acc[1] + g, acc[2] + b] as [number, number, number],
      [0, 0, 0] as [number, number, number],
    );
    const avg = sum.map((v) => Math.round(v / rgbs.length)) as [number, number, number];
    return '#' + avg.map((v) => v.toString(16).padStart(2, '0')).join('');
  }

  const liquidColor = $derived.by(() => {
    if (!cur) return WATER_COLOR;
    const c = cur;
    const knownIngs = c.ingredients.filter((_, i) => i !== c.unknownIdx);
    const activeKnown = phase === 'intro' ? knownIngs.slice(0, introDropsCompleted) : knownIngs;
    const colors = [WATER_COLOR, ...activeKnown.map((ing) => ing.color)];
    if (phase === 'brewing' || phase === 'feedback') {
      colors.push(c.ingredients[c.unknownIdx].color);
    }
    return mixColors(colors);
  });

  const spoonSizes = $derived(maxNum >= 15 ? [1, 2, 5, 10] : [1, 2, 5]) as readonly number[];
  const unknownIng = $derived(cur ? cur.ingredients[cur.unknownIdx] : null);
  const medal = $derived(score / count >= 0.9 ? '🥇' : score / count >= 0.6 ? '🥈' : '🥉');
  const progressPct = $derived((round / count) * 100);

  const feedbackMsg = $derived.by(() => {
    if (kind === 'perfect') return '✨ Lektvar zazářil! Výborně!';
    if (kind === 'weak') return '💧 Skoro! Zkus znovu.';
    return '💥 PUF! Zkus to znovu!';
  });
</script>

<svelte:window onkeydown={handleKey} />

{#if cur}
  <div class="game" data-testid="cauldron" data-answer={cur.correctAnswer} data-phase={phase}>
    {#if phase !== 'done'}
      <div class="progress-wrap">
        <div class="progress-bar" style="width: {progressPct}%"></div>
        <span class="progress-label">{round + 1} / {count}</span>
      </div>

      <CauldronCustomer name={cur.customerName} emoji={cur.customerEmoji} line={cur.customerLine} />

      <CauldronRecipe
        recipeName={cur.recipeName}
        total={cur.total}
        ingredients={cur.ingredients}
        unknownIdx={cur.unknownIdx}
        {measuredAmount}
        {phase}
        {kind}
        correctAnswer={cur.correctAnswer}
      />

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

      {#if (phase === 'intro' || phase === 'playing') && unknownIng}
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
      <div class="done" data-testid="done-screen">
        <div class="done-medal">{medal}</div>
        <div class="done-score" data-testid="done-score">{score} / {count}</div>
        <div class="done-label">správných lektvarů</div>
        <div class="done-btns">
          <button class="btn-action restart" data-testid="done-restart" onclick={restart}>
            🔄 Znovu
          </button>
          <button
            class="btn-action home"
            data-testid="done-home"
            onclick={() => goto(mathUrl('cauldron'))}
          >
            📋 Nastavení
          </button>
        </div>
      </div>
    {/if}
  </div>
{/if}

<style>
  .game {
    width: 100%;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 12px;
    padding-bottom: 28px;
  }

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
    background: linear-gradient(90deg, #a78bfa, #c4b5fd);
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
    flex-wrap: wrap;
    justify-content: center;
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
    background: linear-gradient(135deg, #a78bfa, #7c3aed);
    color: white;
  }
  .btn-action.home {
    background: linear-gradient(135deg, #94a3b8, #64748b);
    color: white;
  }
</style>

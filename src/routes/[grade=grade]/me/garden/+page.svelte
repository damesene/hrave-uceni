<script lang="ts">
  import { untrack } from 'svelte';
  import type { PageProps } from './$types';
  import Feedback from '#lib/components/Feedback.svelte';
  import PlotPicture from '#lib/garden/art/PlotPicture.svelte';
  import WateringCan from '#lib/garden/art/WateringCan.svelte';
  import Weed from '#lib/garden/art/Weed.svelte';
  import {
    giveFruit,
    harvest,
    harvestYield,
    stage,
    wateringsLeft,
    type GardenState,
    type Plant,
  } from '#lib/garden/garden.js';
  import {
    movePlantPurchase,
    purchase,
    removePlantPurchase,
    seedPurchase,
    type PurchaseKind,
  } from '#lib/garden/purchases.js';
  import {
    AREAS,
    CAN_SIZE,
    FRUITS,
    getSeed,
    KIND_NAMES,
    SEED_PRICE,
    SEEDS,
    type FruitId,
    type Seed,
  } from '#lib/garden/seeds.js';
  import { czechPlural } from '#lib/games/world/clock.js';
  import { unlocked, unlockText } from '#lib/nest/catalogue.js';
  import { THANKS } from '#lib/nest/food.js';
  import { SUBJECTS } from '#lib/curriculum/games.js';
  import { routes } from '#lib/routes.js';
  import {
    learnStats,
    openGarden,
    peekGarden,
    progressReady,
    saveGarden,
    wateringIn,
    weedSubject,
    type GardenView,
  } from '#lib/state/garden.js';
  import { gradeProgress } from '#lib/state/shown-progress.js';

  /**
   * The garden (accounts plan, F6b): practice as care. The watering can
   * starts a short practice round, games played elsewhere bring rain, weeds
   * ask about known things, fruit trees bear fruit for the owl. Seeds cost
   * acorns; moving and pulling out are free. Nothing wilts or dies.
   */
  let { data }: PageProps = $props();

  // svelte-ignore state_referenced_locally
  const wallet = data.wallet;
  // svelte-ignore state_referenced_locally
  let garden = $state<GardenState>(peekGarden(data.grade, data.categories));
  // svelte-ignore state_referenced_locally
  let balance = $state(data.balance);
  // svelte-ignore state_referenced_locally
  const stats = learnStats(gradeProgress(data.grade), Date.now());
  const subjects = $derived(wateringIn(data.grade));

  let message = $state<{ kind: 'right' | 'info'; text: string } | null>(null);
  let synced = false;
  // The games since the last visit, counted once the progress is loaded (at once, or after the
  // app start's request).
  $effect(() => {
    if (synced || !progressReady()) return;
    synced = true;
    const view = untrack(() => openGarden(data.grade, data.categories, data.words, Date.now()));
    garden = view.state;
    message = newsText(view);
  });
  /** The plot a dialog is open for, and what it asks. */
  let open = $state<number | null>(null);
  let step = $state<'menu' | 'seed' | 'remove'>('menu');
  let chosenSeed = $state<Seed | null>(null);
  /** Moving: the plot being moved, waiting for where. */
  let moving = $state<number | null>(null);
  let dialog = $state<HTMLDialogElement>();
  let busy = $state(false);

  const plantOpen = $derived(open === null ? null : garden.plots[open]);
  const seedOpen = $derived(plantOpen ? getSeed(plantOpen.seed) : undefined);
  const basket = $derived(
    (Object.entries(garden.basket) as [FruitId, number][]).filter(([, n]) => n > 0),
  );

  function newsText(news: GardenView): { kind: 'info'; text: string } | null {
    const parts: string[] = [];
    if (news.rain > 0) parts.push(`Od minule ${news.rain}× zapršelo 🌧️`);
    if (news.newFruit > 0) parts.push('dozrálo ovoce 🧺');
    if (news.newWeeds > 0) parts.push('vyrostl plevel 🌿');
    return parts.length ? { kind: 'info', text: parts.join(', ') } : null;
  }

  const drops = (n: number) => `${n}\u00a0${czechPlural(n, ['kapka', 'kapky', 'kapek'])}`;
  /** "půl zalití", "2 zalití", "1,5 zalití" (the same word for every number). */
  const waterings = (n: number) =>
    n === 0.5 ? 'půl zalití' : `${String(n).replace('.', ',')}\u00a0zalití`;

  function stageText(plant: Plant): string {
    const s = stage(plant);
    const seed = getSeed(plant.seed);
    if (s === 'grown') return seed?.kind === 'flower' ? 'Kvete 🌸' : 'V plné kráse ✨';
    const left = wateringsLeft(plant);
    const now = s === 'seed' ? 'Semínko v zemi' : s === 'sprout' ? 'Klíček' : 'Roste';
    return `${now} · ještě ${waterings(left)}`;
  }

  function plotLabel(i: number, plant: Plant | null): string {
    if (!plant) return `Záhon ${i + 1}: prázdný, zasadit`;
    const seed = getSeed(plant.seed);
    const fruit = harvestYield(plant) > 0 ? ', ovoce ke sklizni' : '';
    return `Záhon ${i + 1}: ${seed?.name}, ${stageText(plant)}${fruit}`;
  }

  function save(next: GardenState) {
    garden = next;
    saveGarden(data.grade, next);
  }

  function openPlot(i: number) {
    if (moving !== null) {
      void move(moving, i);
      return;
    }
    message = null;
    open = i;
    step = garden.plots[i] ? 'menu' : 'seed';
    chosenSeed = null;
    dialog?.showModal();
  }

  function close() {
    dialog?.close();
    open = null;
    chosenSeed = null;
  }

  async function run<A>(kind: PurchaseKind<GardenState, A>, args: A, done: string) {
    if (busy) return false;
    busy = true;
    const result = await purchase(kind, garden, args, wallet, Date.now());
    busy = false;
    if (!result.ok) {
      message = {
        kind: 'info',
        text:
          result.reason === 'short'
            ? `Ještě nasbírej ${result.missing}\u00a0🌰`
            : 'Tohle teď nejde.',
      };
      return false;
    }
    save(result.state);
    balance = result.balance;
    message = { kind: 'right', text: done };
    return true;
  }

  async function sow() {
    const plot = open;
    const seed = chosenSeed;
    close();
    if (plot === null || !seed) return;
    await run(seedPurchase, { plot, seed: seed.id, stats }, `Zasazeno! 🌱`);
  }

  async function pullOut() {
    const plot = open;
    close();
    if (plot !== null) await run(removePlantPurchase, { plot }, 'Záhon je volný.');
  }

  function startMove() {
    moving = open;
    close();
    message = { kind: 'info', text: 'Ťukni na záhon, kam ji přesadit.' };
  }

  async function move(from: number, to: number) {
    moving = null;
    if (from === to) {
      message = null;
      return;
    }
    await run(movePlantPurchase, { from, to }, 'Přesazeno 🌱');
  }

  function pick() {
    const plot = open;
    close();
    if (plot === null) return;
    const before = garden.plots[plot];
    const n = before ? harvestYield(before) : 0;
    save(harvest(garden, plot));
    message = { kind: 'right', text: `Do košíku: ${n}\u00a0🧺` };
  }

  function feed(fruit: FruitId) {
    save(giveFruit(garden, fruit));
    message = { kind: 'right', text: `Sova: ${THANKS}` };
  }

  const seedState = (seed: Seed) =>
    !unlocked(seed.unlock, stats) ? 'locked' : balance < SEED_PRICE[seed.kind] ? 'short' : 'buy';
</script>

<svelte:head>
  <title>Hravé učení: zahrádka</title>
</svelte:head>

<div class="page" data-subject="world" data-testid="garden">
  <header class="top">
    <a class="btn btn-secondary btn-sm" href={routes.me(data.grade)} data-testid="garden-back">
      ⬅ Zpět
    </a>
    <h1>Zahrádka</h1>
    <span
      class="balance"
      data-testid="garden-balance"
      data-balance={balance}
      aria-label="Máš {balance} žaludů"
    >
      🌰 {balance}
    </span>
  </header>
  {#if wallet.demo}
    <p class="demo">Ukázka: žaludy jen na zkoušku</p>
  {/if}

  <div class="message" aria-live="polite">
    {#if message}
      <Feedback kind={message.kind} text={message.text} testid="garden-message" />
    {/if}
  </div>

  <div class="layout">
    <section class="care glass" aria-labelledby="garden-can-title">
      <div class="can" aria-hidden="true">
        <svg viewBox="0 0 120 90"><WateringCan level={garden.water} /></svg>
      </div>
      <div class="can-text">
        <h2 id="garden-can-title">Konvička</h2>
        <p data-testid="garden-water" data-water={garden.water}>
          {garden.water > 0
            ? `V konvičce ${drops(garden.water)} z ${CAN_SIZE}`
            : 'Za každou odpověď kapka 💧'}
        </p>
      </div>
      {#if subjects.length}
        <div class="water-buttons">
          {#each subjects as subject (subject)}
            {@const def = SUBJECTS.find((s) => s.id === subject)}
            <a
              class="btn btn-primary"
              href={routes.watering(data.grade, subject)}
              data-subject={subject}
              data-testid="garden-water-{subject}"
            >
              💧 Zalít: {def?.name}
            </a>
          {/each}
        </div>
      {:else}
        <p class="note">Až si zahraješ, bude čím zalévat 🌱</p>
      {/if}
      <p class="note rain">🌧️ Po každé hře zaprší a zahrádka trochu povyroste.</p>
    </section>

    <section class="meadow" aria-labelledby="garden-plots-title">
      <h2 id="garden-plots-title" class="area">🌼 {AREAS[garden.area].name}</h2>
      {#if garden.weeds.length}
        <div class="weeds" data-testid="garden-weeds">
          <p>Plevel: ťukni a správnou odpovědí ho vytrhneš.</p>
          <ul>
            {#each garden.weeds as weed (weed.id)}
              {@const subject = weedSubject(weed.item)}
              {#if subject}
                <li>
                  <a
                    class="weed"
                    href={routes.watering(data.grade, subject, weed.id)}
                    aria-label="Vytrhnout plevel"
                    data-testid="garden-weed-{weed.id}"
                  >
                    <svg viewBox="-24 -52 48 56" aria-hidden="true"><Weed /></svg>
                  </a>
                </li>
              {/if}
            {/each}
          </ul>
        </div>
      {/if}
      <ul class="plots" data-testid="garden-plots" data-count={garden.plots.length}>
        {#each garden.plots as plant, i (i)}
          <li>
            <button
              type="button"
              class="plot"
              class:moving={moving === i}
              aria-pressed={moving === null ? undefined : moving === i}
              class:empty={!plant}
              aria-label={plotLabel(i, plant)}
              onclick={() => openPlot(i)}
              data-testid="garden-plot-{i}"
              data-seed={plant?.seed ?? ''}
              data-stage={plant ? stage(plant) : 'empty'}
            >
              <PlotPicture {plant} />
              {#if plant && harvestYield(plant) > 0}
                <span class="ripe" aria-hidden="true">🧺</span>
              {/if}
            </button>
          </li>
        {/each}
      </ul>
      <p class="note">Za každou hotovou stránku alba přibude 6 záhonů.</p>
      {#if basket.length}
        <div class="basket" data-testid="garden-basket">
          <span>🧺 Košík:</span>
          {#each basket as [fruit, n] (fruit)}
            <button
              class="btn btn-secondary btn-sm"
              type="button"
              onclick={() => feed(fruit)}
              data-testid="garden-feed-{fruit}"
            >
              {FRUITS[fruit].emoji}
              {n} · Dát sově
            </button>
          {/each}
        </div>
      {/if}
      <a
        class="btn btn-secondary feeder-link"
        href={routes.feeder(data.grade)}
        data-testid="garden-feeder"
      >
        🐿️ Krmítko a přání
      </a>
    </section>
  </div>

  <dialog
    bind:this={dialog}
    class="sheet glass"
    aria-labelledby="garden-dialog-title"
    onclose={() => (open = null)}
    data-testid="garden-dialog"
  >
    {#if open !== null}
      {#if step === 'seed' && !chosenSeed}
        <h2 id="garden-dialog-title">Co zasadit?</h2>
        <ul class="seeds">
          {#each SEEDS as seed (seed.id)}
            {@const s = seedState(seed)}
            <li class="seed" data-testid="garden-seed-{seed.id}" data-state={s}>
              <span class="seed-picture">
                <PlotPicture
                  plant={{ seed: seed.id, growth: 99, fruit: seed.fruit ? 2 : 0, cared: false }}
                  still
                />
              </span>
              <span class="seed-name">{seed.name}</span>
              <span class="seed-kind">
                {KIND_NAMES[seed.kind]} · {SEED_PRICE[seed.kind]}&nbsp;🌰
              </span>
              {#if s === 'buy'}
                <button
                  class="btn btn-primary btn-sm btn-block"
                  type="button"
                  onclick={() => (chosenSeed = seed)}
                  data-testid="garden-pick-{seed.id}"
                >
                  Vybrat
                </button>
              {:else if s === 'short'}
                <span class="note">Ještě nasbírej {SEED_PRICE[seed.kind] - balance}&nbsp;🌰</span>
              {:else}
                <span class="note">🔒 {unlockText(seed.unlock)}</span>
              {/if}
            </li>
          {/each}
        </ul>
        <div class="actions">
          <button
            class="btn btn-secondary"
            type="button"
            onclick={close}
            data-testid="garden-cancel"
          >
            Zavřít
          </button>
        </div>
      {:else if step === 'seed' && chosenSeed}
        <h2 id="garden-dialog-title">
          Zasadit {chosenSeed.accusative} za {SEED_PRICE[chosenSeed.kind]}&nbsp;🌰?
        </h2>
        <div class="actions">
          <button
            class="btn btn-secondary"
            type="button"
            onclick={() => (chosenSeed = null)}
            data-testid="garden-no"
          >
            Ne
          </button>
          <button
            class="btn btn-primary"
            type="button"
            onclick={sow}
            disabled={busy}
            data-testid="garden-yes"
          >
            Zasadit
          </button>
        </div>
      {:else if plantOpen && seedOpen && step === 'remove'}
        <h2 id="garden-dialog-title">Vytrhnout {seedOpen.accusative}? Semínko se nevrátí.</h2>
        <div class="actions">
          <button
            class="btn btn-secondary"
            type="button"
            onclick={() => (step = 'menu')}
            data-testid="garden-no"
          >
            Ne
          </button>
          <button class="btn btn-primary" type="button" onclick={pullOut} data-testid="garden-yes">
            Vytrhnout
          </button>
        </div>
      {:else if plantOpen && seedOpen}
        <span class="big"><PlotPicture plant={plantOpen} still /></span>
        <h2 id="garden-dialog-title">{seedOpen.name}</h2>
        <p class="stage" data-testid="garden-stage">{stageText(plantOpen)}</p>
        <div class="menu">
          {#if harvestYield(plantOpen) > 0}
            <button
              class="btn btn-primary btn-block"
              type="button"
              onclick={pick}
              data-testid="garden-harvest"
            >
              🧺 Sklidit {harvestYield(plantOpen)}&nbsp;{FRUITS[seedOpen.fruit!].emoji}
            </button>
          {/if}
          <button
            class="btn btn-secondary btn-block"
            type="button"
            onclick={startMove}
            data-testid="garden-move"
          >
            ↔️ Přesadit
          </button>
          <button
            class="btn btn-secondary btn-block"
            type="button"
            onclick={() => (step = 'remove')}
            data-testid="garden-remove"
          >
            Vytrhnout
          </button>
          <button
            class="btn btn-quiet btn-block"
            type="button"
            onclick={close}
            data-testid="garden-cancel"
          >
            Zavřít
          </button>
        </div>
      {/if}
    {/if}
  </dialog>
</div>

<style>
  .page {
    max-width: 1100px;
    margin: 0 auto;
    padding: 12px 16px 32px;
    color: var(--text);
  }
  /* Room on the right for the theme button (fixed, 44px). */
  .top {
    display: flex;
    align-items: center;
    gap: 10px;
    padding-right: 52px;
  }
  h1 {
    flex: 1;
    min-width: 0;
    font-family: var(--font-display);
    font-size: var(--fs-2xl);
    line-height: 1.2;
    text-align: center;
  }
  .balance {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
    padding: 0 14px;
    border-radius: var(--radius-pill);
    background: var(--card-solid);
    border: 2px solid var(--border-strong);
    font-family: var(--font-display);
    font-size: var(--fs-lg);
    font-weight: 700;
    white-space: nowrap;
  }
  .demo,
  .note {
    font-size: var(--fs-sm);
    font-weight: 700;
    color: var(--text-light);
  }
  .demo {
    margin-top: 4px;
    text-align: center;
  }
  .message {
    display: flex;
    justify-content: center;
    min-height: 8px;
    margin-top: 6px;
  }

  .layout {
    display: grid;
    gap: 14px;
    margin-top: 8px;
  }
  @media (min-width: 860px) {
    .layout {
      grid-template-columns: 300px minmax(0, 1fr);
      align-items: start;
    }
  }

  .care {
    display: grid;
    grid-template-columns: 96px 1fr;
    gap: 6px 12px;
    align-items: center;
    padding: 12px 14px;
    border-radius: var(--radius-lg);
  }
  .can {
    width: 96px;
    height: 72px;
  }
  .can svg,
  .weed svg {
    display: block;
    width: 100%;
    height: 100%;
    overflow: visible;
  }
  h2 {
    font-family: var(--font-display);
    font-size: var(--fs-lg);
    line-height: 1.2;
  }
  .can-text p {
    font-weight: 700;
    color: var(--subject-ink);
  }
  .water-buttons,
  .care .note {
    grid-column: 1 / -1;
  }
  .water-buttons {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .water-buttons .btn {
    flex: 1 1 140px;
  }
  .rain {
    margin-top: 2px;
  }

  .meadow {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .area {
    text-align: center;
  }
  .weeds {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: center;
    gap: 6px 10px;
    font-weight: 700;
  }
  .weeds ul {
    display: flex;
    gap: 8px;
    list-style: none;
    margin: 0;
    padding: 0;
  }
  .weed {
    display: grid;
    place-items: center;
    width: 56px;
    height: 56px;
    padding: 4px;
    border-radius: var(--radius-md);
    background: var(--card-solid);
    border: 2px solid var(--border);
  }

  .plots {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(96px, 1fr));
    gap: 8px;
  }
  .plot {
    position: relative;
    width: 100%;
    aspect-ratio: 84 / 104;
    min-height: 96px;
    padding: 6px 4px 10px;
    border-radius: var(--radius-md);
    border: 2px solid var(--border);
    background: var(--subject-tint);
    cursor: pointer;
  }
  .plot.empty {
    background: var(--card-solid);
  }
  .plot.moving {
    outline: 3px solid var(--subject-accent);
    outline-offset: 2px;
  }
  .ripe {
    position: absolute;
    top: 4px;
    right: 4px;
    font-size: 1.2rem;
    line-height: 1;
  }
  .basket {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: center;
    justify-content: center;
    font-weight: 700;
  }
  .feeder-link {
    align-self: center;
  }

  .sheet {
    margin: auto;
    width: min(92vw, 560px);
    max-height: 90svh;
    overflow: auto;
    padding: 16px;
    border-radius: var(--radius-lg);
    color: var(--text);
    text-align: center;
  }
  .sheet::backdrop {
    background: rgb(0 0 0 / 0.35);
  }
  .sheet h2 {
    font-size: var(--fs-xl);
    margin-bottom: 10px;
  }
  .seeds {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(120px, 1fr));
    gap: 8px;
  }
  .seed {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    padding: 8px;
    border-radius: var(--radius-md);
    background: var(--card-solid);
    border: 1px solid var(--border);
  }
  .seed-picture {
    display: block;
    width: 64px;
    height: 76px;
  }
  .seed-name {
    font-family: var(--font-display);
    font-weight: 700;
    line-height: 1.2;
  }
  .seed-kind {
    font-size: var(--fs-sm);
    font-weight: 700;
  }
  .seed .note {
    min-height: 44px;
    display: flex;
    align-items: center;
  }
  .seed .btn {
    margin-top: auto;
  }
  .big {
    display: block;
    width: 110px;
    height: 136px;
    margin: 0 auto;
  }
  .stage {
    font-weight: 700;
    color: var(--subject-ink);
  }
  .menu {
    display: flex;
    flex-direction: column;
    gap: 8px;
    margin-top: 12px;
  }
  .actions {
    display: flex;
    gap: 10px;
    justify-content: center;
    margin-top: 14px;
  }
  .actions .btn {
    flex: 1;
  }

  @media (max-width: 420px) {
    .page {
      padding: 10px 10px 28px;
    }
    h1 {
      font-size: var(--fs-xl);
    }
    .plots {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
    .seeds {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
</style>

<script lang="ts">
  import type { PageProps } from './$types';
  import Feedback from '#lib/components/Feedback.svelte';
  import AreaBackdrop from '#lib/garden/art/AreaBackdrop.svelte';
  import PlotPicture from '#lib/garden/art/PlotPicture.svelte';
  import WateringCan from '#lib/garden/art/WateringCan.svelte';
  import Weed from '#lib/garden/art/Weed.svelte';
  import {
    basketRoom,
    cellsOf,
    harvestYield,
    MOVE_TEXT,
    moveTargetAt,
    placeAt,
    plantAt,
    plantKind,
    stage,
    wateringsLeft,
    type AreaState,
    type Plant,
  } from '#lib/garden/garden.js';
  import {
    AREAS,
    areaOfGrade,
    areaSeeds,
    CAN_SIZE,
    FIT_TEXT,
    getSeed,
    KIND_NAMES,
    PRODUCE,
    SEED_PRICE,
    type Seed,
  } from '#lib/garden/seeds.js';
  import { GARDEN } from '#lib/economy/numbers.js';
  import { czechPlural } from '#lib/games/world/clock.js';
  import { unlocked, unlockText } from '#lib/nest/catalogue.js';
  import { FEEDER_FOODS, getFeederFood } from '#lib/nest/feeder.js';
  import { THANKS } from '#lib/nest/food.js';
  import { getWish } from '#lib/nest/wishes.js';
  import { routes } from '#lib/routes.js';
  import { account, buy, changeGarden, type ShopResult } from '#lib/state/account.svelte.js';
  import {
    albumsOf,
    areaViews,
    BED_ROWS,
    feederShown,
    gardenShown,
    wateringIn,
    weedsShown,
    weedSubject,
    wishesShown,
    type AreaView,
  } from '#lib/state/garden.js';
  import { gardenNews, type GardenNews } from '#lib/state/yard-news.js';

  /**
   * The garden (accounts plan, F6b, "Garden v2"): one per account, an area
   * per grade, each a bed of 2 rows and 1 to 6 columns. The watering can
   * starts a short practice round, games played elsewhere bring sunshine, weeds
   * ask about known things, plants bear produce for the basket (the owl, a
   * friend's wish, the feeder). Seeds, columns and areas cost acorns (one
   * request each, `buy`); moving, pulling out, picking and giving from the
   * basket are free (with the next results batch, `changeGarden`). Nothing
   * wilts or dies. Everything shown is the wallet's (synced).
   */
  let { data }: PageProps = $props();

  const garden = $derived(gardenShown());
  const balance = $derived(account.wallet?.acorns ?? 0);
  const stats = $derived(account.stats ?? { knownWords: 0, knownFacts: 0, games: 0, stickers: 0 });
  const subjects = $derived(wateringIn(data.grade, data.words));
  const weeds = $derived(weedsShown(data.grade, data.words));
  const album = $derived(albumsOf(data.byGrade));
  const areas = $derived(areaViews(garden, album));
  const feeder = $derived(feederShown());
  const wishes = $derived(wishesShown());
  const firstArea = $derived(areaOfGrade(data.grade));

  let message = $state<{ kind: 'right' | 'info'; text: string } | null>(null);
  let noted = false;
  // What came since this device last showed the garden, once the wallet is the API's.
  $effect(() => {
    if (noted || !account.walletLoaded) return;
    noted = true;
    message = newsText(gardenNews(garden));
  });

  /** What the dialog shows. */
  type Sheet =
    | { kind: 'sow'; area: string; col: number; row: number; seed: Seed | null }
    | { kind: 'plant'; area: string; col: number; row: number; remove: boolean }
    | { kind: 'column'; area: string; price: number }
    | { kind: 'area'; area: string; price: number }
    | { kind: 'basket'; produce: string };
  let sheet = $state<Sheet | null>(null);
  /** Moving: the plant being moved, waiting for where. */
  let moving = $state<{ area: string; col: number; row: number } | null>(null);
  let dialog = $state<HTMLDialogElement>();
  let busy = $state(false);

  const plantOf = (area: string, col: number, row: number): Plant | undefined => {
    const a = garden.areas[area];
    return a ? a.plants[plantAt(a, col, row)] : undefined;
  };
  const sheetPlant = $derived(
    sheet?.kind === 'plant' ? plantOf(sheet.area, sheet.col, sheet.row) : undefined,
  );
  const basket = $derived(Object.entries(garden.basket).filter(([, n]) => n > 0));
  const produceOf = (id: string) =>
    PRODUCE[id as keyof typeof PRODUCE] ?? { name: id, accusative: id, emoji: '🧺' };

  function newsText(news: GardenNews | null): { kind: 'info'; text: string } | null {
    if (!news) return null;
    const parts: string[] = [];
    if (news.sunshine > 0) parts.push(`Od minule ${news.sunshine}× zasvítilo sluníčko ☀️`);
    if (news.newFruit) parts.push('dozrálo ovoce 🧺');
    if (news.newWeeds) parts.push('vyrostl plevel 🌿');
    return parts.length ? { kind: 'info', text: parts.join(', ') } : null;
  }

  const drops = (n: number) => `${n}\u00a0${czechPlural(n, ['kapka', 'kapky', 'kapek'])}`;
  /** "půl zalití", "2 zalití", "1,5 zalití" (the same word for every number). */
  const waterings = (n: number) =>
    n === 0.5 ? 'půl zalití' : `${String(n).replace('.', ',')}\u00a0zalití`;

  function stageText(plant: Plant): string {
    const s = stage(plant);
    if (s === 'grown') return plantKind(plant) === 'flower' ? 'Kvete 🌸' : 'V plné kráse ✨';
    const left = wateringsLeft(plant);
    const now = s === 'seed' ? 'Semínko v zemi' : s === 'sprout' ? 'Klíček' : 'Roste';
    return `${now} · ještě ${waterings(left)}`;
  }

  const plantName = (plant: Plant) => getSeed(plant.seed)?.name ?? 'Rostlinka';

  function plantLabel(plant: Plant): string {
    const ripe = harvestYield(plant) > 0 ? ', úroda ke sklizni' : '';
    return `${plantName(plant)}, ${stageText(plant)}${ripe}`;
  }

  /** The bed's places: every plant once (at its top left cell), every empty cell. */
  function places(area: AreaState) {
    const out: { col: number; row: number; plant: Plant | null }[] = [];
    for (let col = 0; col < area.columns; col++)
      for (let row = 0; row < BED_ROWS; row++) {
        const i = plantAt(area, col, row);
        if (i < 0) out.push({ col, row, plant: null });
        else {
          const p = area.plants[i];
          if (p.col === col && p.row === row) out.push({ col, row, plant: p });
        }
      }
    // A plant past the columns (data changed) is never cut off: the grid widens for it.
    return out;
  }
  const bedColumns = (area: AreaState) =>
    Math.max(area.columns, ...area.plants.flatMap((p) => cellsOf(p).map(([c]) => c + 1)));
  const span = (plant: Plant) => {
    const cells = cellsOf(plant);
    const cols = new Set(cells.map(([c]) => c)).size;
    const rows = new Set(cells.map(([, r]) => r)).size;
    return `grid-column: ${plant.col + 1} / span ${cols}; grid-row: ${plant.row + 1} / span ${rows};`;
  };

  function open(next: Sheet) {
    message = null;
    sheet = next;
    if (!dialog?.open) dialog?.showModal();
  }

  function close() {
    dialog?.close();
    sheet = null;
  }

  function tapCell(area: string, col: number, row: number) {
    if (moving) return moveTo(area, col, row);
    open({ kind: 'sow', area, col, row, seed: null });
  }

  function tapPlant(area: string, plant: Plant) {
    if (moving) {
      const same = moving.area === area && plantOf(area, moving.col, moving.row) === plant;
      if (same) {
        moving = null;
        message = null;
      } else moveTo(area, plant.col, plant.row);
      return;
    }
    open({ kind: 'plant', area, col: plant.col, row: plant.row, remove: false });
  }

  /**
   * While moving: where a tap on this place would put the plant (`moveTargetAt`:
   * the block of its shape there, what grows in it swapping into its old
   * place), or the short reason it cannot; null when not moving or not this area.
   */
  function targetOf(area: string, col: number, row: number) {
    if (!moving || moving.area !== area) return null;
    const m = moving;
    if (plantOf(area, col, row) === plantOf(area, m.col, m.row)) return null;
    const t = moveTargetAt(garden, area, m.col, m.row, col, row);
    return t.ok ? { ok: true as const } : { ok: false as const, text: refusalText(t.reason) };
  }
  function refusalText(reason: 'none' | 'here' | 'outside' | 'split'): string {
    return reason === 'none' ? MOVE_TEXT.outside : MOVE_TEXT[reason];
  }

  /** Where a seed goes from the tapped cell, or null (its shape does not fit there). */
  const where = (s: Extract<Sheet, { kind: 'sow' }>, seed: Seed) =>
    placeAt(garden, s.area, seed.id, s.col, s.row);

  function seedState(s: Extract<Sheet, { kind: 'sow' }>, seed: Seed) {
    if (!where(s, seed)) return 'nofit';
    if (!unlocked(seed.unlock, stats)) return 'locked';
    return balance < SEED_PRICE[seed.kind] ? 'short' : 'buy';
  }

  function notNow(result: ShopResult, short = 'Na to ještě nemáš dost žaludů.') {
    return {
      kind: 'info' as const,
      text: !result.ok && result.reason === 'short' ? short : 'Teď to nejde, zkus to za chvilku.',
    };
  }

  async function sow() {
    const s = sheet;
    close();
    if (s?.kind !== 'sow' || !s.seed || busy) return;
    const at = where(s, s.seed);
    if (!at) return;
    busy = true;
    const result = await buy(data.grade, 'seed', { seed: s.seed.id, area: s.area, ...at }, album);
    busy = false;
    message = result.ok ? { kind: 'right', text: 'Zasazeno! 🌱' } : notNow(result);
  }

  async function widen() {
    const s = sheet;
    close();
    if ((s?.kind !== 'column' && s?.kind !== 'area') || busy) return;
    busy = true;
    const result = await buy(data.grade, s.kind, { area: s.area }, album);
    busy = false;
    const name = AREAS[s.area as keyof typeof AREAS]?.name ?? '';
    message = result.ok
      ? {
          kind: 'right',
          text: s.kind === 'column' ? 'Záhon je větší! 🌱' : `${name}: otevřeno! 🌱`,
        }
      : notNow(result);
  }

  function pullOut() {
    const s = sheet;
    close();
    if (s?.kind !== 'plant') return;
    changeGarden(data.grade, 'remove-plant', { area: s.area, col: s.col, row: s.row });
    message = { kind: 'right', text: 'Místo je volné.' };
  }

  function startMove() {
    const s = sheet;
    close();
    if (s?.kind !== 'plant') return;
    moving = { area: s.area, col: s.col, row: s.row };
    message = { kind: 'info', text: 'Ťukni, kam ji přesadit. Co tam roste, se prohodí.' };
  }

  function moveTo(area: string, col: number, row: number) {
    const m = moving!;
    if (area !== m.area) {
      moving = null;
      message = { kind: 'info', text: 'Přesadit jde jen na tomhle záhonu.' };
      return;
    }
    const to = moveTargetAt(garden, area, m.col, m.row, col, row);
    if (!to.ok) {
      message = { kind: 'info', text: `${refusalText(to.reason)} Ťukni na jiné místo.` };
      return;
    }
    // Something grows where it goes: the two swap.
    const a = garden.areas[area]!;
    const mine = plantAt(a, m.col, m.row);
    const block = cellsOf({ seed: a.plants[mine].seed, col: to.col, row: to.row });
    const swapped = block.some(([c, r]) => ![-1, mine].includes(plantAt(a, c, r)));
    moving = null;
    changeGarden(data.grade, 'move-plant', {
      area,
      col: m.col,
      row: m.row,
      toCol: to.col,
      toRow: to.row,
    });
    message = { kind: 'right', text: swapped ? 'Prohozeno 🌱' : 'Přesazeno 🌱' };
  }

  function pick() {
    const s = sheet;
    close();
    if (s?.kind !== 'plant') return;
    const before = plantOf(s.area, s.col, s.row);
    const seed = before && getSeed(before.seed);
    if (!before || !seed?.produce) return;
    const n = Math.min(harvestYield(before), basketRoom(garden, seed.produce));
    changeGarden(data.grade, 'harvest', { area: s.area, col: s.col, row: s.row });
    message = { kind: 'right', text: `Do košíku: ${n}\u00a0${PRODUCE[seed.produce].emoji}` };
  }

  /** What one produce from the basket can do now. */
  function basketUses(produce: string) {
    const open = wishes.open ? getWish(wishes.open.id) : undefined;
    const wish = open?.gift.produce?.includes(produce as never) ? open : undefined;
    const food = feeder.food
      ? undefined
      : FEEDER_FOODS.find((f) => f.produce?.includes(produce as never));
    return { wish, food };
  }

  function give(to: 'owl' | 'wish' | 'feeder') {
    const s = sheet;
    close();
    if (s?.kind !== 'basket') return;
    const uses = basketUses(s.produce);
    if (to === 'owl') {
      changeGarden(data.grade, 'give-fruit', { fruit: s.produce });
      message = { kind: 'right', text: `Sova: ${THANKS}` };
    } else if (to === 'wish' && uses.wish) {
      changeGarden(data.grade, 'basket-gift', { wish: uses.wish.id });
      message = { kind: 'right', text: `${uses.wish.joy} 💛 Nová nálepka v albu 📒` };
    } else if (to === 'feeder' && uses.food) {
      changeGarden(data.grade, 'basket-feeder', { food: uses.food.id });
      message = {
        kind: 'right',
        text: `${produceOf(s.produce).emoji} je v krmítku. Kdo přijde po další hře? 👀`,
      };
    }
  }

  const areaTitle = (view: AreaView) =>
    view.area ? `${view.area.emoji} ${view.area.name}` : '🌱 Záhonek';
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
        <p data-testid="garden-water-level" data-water={garden.water}>
          {garden.water > 0
            ? `V konvičce ${drops(garden.water)} z ${CAN_SIZE}`
            : 'Za každou odpověď kapka 💧'}
        </p>
      </div>
      {#if subjects.length}
        <div class="water-buttons">
          <a
            class="btn btn-primary"
            href={routes.gardenWater(data.grade)}
            data-testid="garden-water"
          >
            💧 Zalít
          </a>
        </div>
      {:else}
        <p class="note">Až si zahraješ, bude čím zalévat 🌱</p>
      {/if}
      <p class="note sun">☀️ Po každé hře zasvítí sluníčko a celá zahrádka trochu povyroste.</p>
      {#if basket.length}
        <div class="basket" data-testid="garden-basket">
          <h2>🧺 Košík</h2>
          <ul>
            {#each basket as [produce, n] (produce)}
              <li>
                <button
                  class="btn btn-secondary btn-sm"
                  type="button"
                  onclick={() => open({ kind: 'basket', produce })}
                  aria-label="{produceOf(produce).name}: {n}"
                  data-testid="garden-produce-{produce}"
                  data-count={n}
                >
                  {produceOf(produce).emoji}&nbsp;{n}
                </button>
              </li>
            {/each}
          </ul>
        </div>
      {/if}
    </section>

    <div class="areas">
      {#if weeds.length}
        <div class="weeds" data-testid="garden-weeds">
          <p>Plevel: ťukni a správnou odpovědí ho vytrhneš.</p>
          <ul>
            {#each weeds as weed, i (weed)}
              {@const subject = weedSubject(weed)}
              {#if subject}
                <li>
                  <a
                    class="weed"
                    href={routes.weed(data.grade, subject, weed)}
                    aria-label="Vytrhnout plevel"
                    data-testid="garden-weed-{i}"
                    data-item={weed}
                  >
                    <svg viewBox="-24 -52 48 56" aria-hidden="true"><Weed /></svg>
                  </a>
                </li>
              {/if}
            {/each}
          </ul>
        </div>
      {/if}

      {#if areas.length === 0}
        <section class="first glass" data-testid="garden-first">
          <h2>🌱 Tvoje zahrádka</h2>
          <p>
            Zahraj si první hru a otevře se ti
            {firstArea ? `${AREAS[firstArea].emoji} ${AREAS[firstArea].name}` : 'první záhon'}.
          </p>
        </section>
      {/if}

      {#each areas as view (view.id)}
        <section
          class="area"
          aria-labelledby="garden-area-{view.id}-title"
          data-testid="garden-area-{view.id}"
          data-state={view.open ? 'open' : (view.offer?.kind ?? '')}
          data-columns={view.open?.columns ?? 0}
        >
          <h2 id="garden-area-{view.id}-title">
            {areaTitle(view)}
            {#if view.area}<span class="grade">{view.area.grade}. třída</span>{/if}
          </h2>
          {#if view.open}
            {@const bed = view.open}
            <div class="bed-row">
              <div class="bed-box">
                <AreaBackdrop area={view.id} />
                <ul
                  class="bed"
                  style="--cols: {bedColumns(bed)}"
                  data-testid="garden-bed-{view.id}"
                >
                  {#each places(bed) as place (`${place.col}-${place.row}`)}
                    {@const target = targetOf(view.id, place.col, place.row)}
                    {#if place.plant}
                      {@const plant = place.plant}
                      <li style={span(plant)}>
                        <button
                          type="button"
                          class="place plant"
                          class:is-chosen={moving?.area === view.id &&
                            plantOf(view.id, moving.col, moving.row) === plant}
                          class:target={target?.ok}
                          class:is-off={target && !target.ok}
                          aria-label={target
                            ? `${plantLabel(plant)}: ${target.ok ? 'prohodit sem' : target.text}`
                            : plantLabel(plant)}
                          title={target && !target.ok ? target.text : undefined}
                          onclick={() => tapPlant(view.id, plant)}
                          data-testid="garden-plant-{view.id}-{plant.col}-{plant.row}"
                          data-seed={plant.seed}
                          data-kind={plantKind(plant)}
                          data-stage={stage(plant)}
                          data-target={target ? (target.ok ? 'ok' : 'no') : undefined}
                        >
                          <PlotPicture {plant} />
                          {#if harvestYield(plant) > 0}
                            <span class="ripe" aria-hidden="true">🧺</span>
                          {/if}
                        </button>
                      </li>
                    {:else}
                      <li style="grid-column: {place.col + 1}; grid-row: {place.row + 1};">
                        <button
                          type="button"
                          class="place empty is-empty"
                          class:target={target?.ok}
                          class:is-off={target && !target.ok}
                          aria-label={target
                            ? `Volné místo: ${target.ok ? 'přesadit sem' : target.text}`
                            : 'Volné místo, zasadit'}
                          title={target && !target.ok ? target.text : undefined}
                          onclick={() => tapCell(view.id, place.col, place.row)}
                          data-testid="garden-cell-{view.id}-{place.col}-{place.row}"
                          data-target={target ? (target.ok ? 'ok' : 'no') : undefined}
                        >
                          <PlotPicture plant={null} />
                        </button>
                      </li>
                    {/if}
                  {/each}
                </ul>
              </div>
              {#if view.column.kind === 'locked'}
                <div
                  class="fence"
                  role="img"
                  aria-label="Zamčený sloupeček"
                  aria-describedby="garden-column-rule-{view.id}"
                  data-testid="garden-column-{view.id}"
                  data-state="locked"
                  data-column={view.column.number}
                >
                  <span class="lock" aria-hidden="true">🔒</span>
                  <span class="short" aria-hidden="true">brzy</span>
                </div>
              {:else if view.column.kind === 'buy'}
                {@const price = view.column.price}
                <div
                  class="fence open"
                  data-testid="garden-column-{view.id}"
                  data-state={balance < price ? 'short' : 'buy'}
                  data-column={view.column.number}
                >
                  {#if balance < price}
                    <span class="lock" aria-hidden="true">➕</span>
                    <span class="price">{price}&nbsp;🌰</span>
                  {:else}
                    <button
                      class="btn btn-primary widen"
                      type="button"
                      onclick={() => open({ kind: 'column', area: view.id, price })}
                      disabled={busy}
                      aria-label="Rozšířit záhon za {price} žaludů"
                      data-testid="garden-widen-{view.id}"
                    >
                      <span class="plus" aria-hidden="true">+</span>
                      <span class="price" aria-hidden="true">{price}&nbsp;🌰</span>
                    </button>
                  {/if}
                </div>
              {/if}
            </div>
            {#if view.column.kind === 'locked'}
              <p
                class="column-rule"
                id="garden-column-rule-{view.id}"
                data-testid="garden-column-rule-{view.id}"
              >
                🔒 Další sloupeček: {view.column.text}
              </p>
            {:else if view.column.kind === 'buy' && balance < view.column.price}
              <p class="column-rule" data-testid="garden-column-rule-{view.id}">
                Další sloupeček za {view.column.price}&nbsp;🌰. Ještě nasbírej {view.column.price -
                  balance}&nbsp;🌰
              </p>
            {/if}
          {:else if view.offer?.kind === 'locked'}
            <p class="offer note" data-testid="garden-area-lock-{view.id}">🔒 {view.offer.text}</p>
          {:else if view.offer?.kind === 'buy'}
            {@const price = view.offer.price}
            {#if balance < price}
              <p class="offer note" data-testid="garden-area-lock-{view.id}">
                Otevře se za {price}&nbsp;🌰. Ještě nasbírej {price - balance}&nbsp;🌰
              </p>
            {:else}
              <button
                class="btn btn-primary offer"
                type="button"
                onclick={() => open({ kind: 'area', area: view.id, price })}
                disabled={busy}
                data-testid="garden-area-buy-{view.id}"
              >
                🌱 Otevřít {view.area?.accusative} za {price}&nbsp;🌰
              </button>
            {/if}
          {/if}
        </section>
      {/each}

      {#if moving}
        <button
          class="btn btn-quiet cancel-move"
          type="button"
          onclick={() => ((moving = null), (message = null))}
          data-testid="garden-move-cancel"
        >
          Nepřesazovat
        </button>
      {/if}

      <a
        class="btn btn-secondary feeder-link"
        href={routes.feeder(data.grade)}
        data-testid="garden-feeder"
      >
        🐿️ Krmítko a přání
      </a>
    </div>
  </div>

  <dialog
    bind:this={dialog}
    class="sheet glass"
    aria-labelledby="garden-dialog-title"
    onclose={() => (sheet = null)}
    data-testid="garden-dialog"
  >
    {#if sheet?.kind === 'sow' && !sheet.seed}
      {@const s = sheet}
      <h2 id="garden-dialog-title">Co zasadit?</h2>
      <ul class="seeds">
        {#each areaSeeds(s.area as never) as seed (seed.id)}
          {@const state = seedState(s, seed)}
          <li class="seed" data-testid="garden-seed-{seed.id}" data-state={state}>
            <span class="seed-picture">
              <PlotPicture
                plant={{
                  seed: seed.id,
                  col: 0,
                  row: 0,
                  growth: 99,
                  produce: seed.produce ? 2 : 0,
                  cared: false,
                }}
                still
              />
            </span>
            <span class="seed-name">{seed.name}</span>
            <span class="seed-kind">
              {KIND_NAMES[seed.kind]} · {SEED_PRICE[seed.kind]}&nbsp;🌰
            </span>
            {#if state === 'buy'}
              <button
                class="btn btn-primary btn-sm btn-block"
                type="button"
                onclick={() => (sheet = { ...s, seed })}
                data-testid="garden-pick-{seed.id}"
              >
                Vybrat
              </button>
            {:else if state === 'short'}
              <span class="note">Ještě nasbírej {SEED_PRICE[seed.kind] - balance}&nbsp;🌰</span>
            {:else if state === 'nofit'}
              <span class="note">🚫 Sem se nevejde. {FIT_TEXT[seed.kind]}</span>
            {:else}
              <span class="note">🔒 {unlockText(seed.unlock)}</span>
            {/if}
          </li>
        {/each}
      </ul>
      <div class="actions">
        <button class="btn btn-secondary" type="button" onclick={close} data-testid="garden-cancel">
          Zavřít
        </button>
      </div>
    {:else if sheet?.kind === 'sow' && sheet.seed}
      {@const s = sheet}
      {@const seed = sheet.seed}
      {@const at = where(s, seed)}
      {@const a = garden.areas[s.area]}
      <h2 id="garden-dialog-title">
        Zasadit {seed.accusative} za {SEED_PRICE[seed.kind]}&nbsp;🌰?
      </h2>
      {#if at && a}
        {@const cells = cellsOf({ seed: seed.id, col: at.col, row: at.row })}
        <p class="note">Tady poroste:</p>
        <div class="where" style="--cols: {a.columns}" data-testid="garden-where">
          {#each { length: a.columns * BED_ROWS }, i (i)}
            {@const col = Math.floor(i / BED_ROWS)}
            {@const row = i % BED_ROWS}
            <span
              style="grid-column: {col + 1}; grid-row: {row + 1};"
              class:here={cells.some(([c, r]) => c === col && r === row)}
              class:taken={plantAt(a, col, row) >= 0}
              data-here={cells.some(([c, r]) => c === col && r === row)}
            ></span>
          {/each}
        </div>
      {/if}
      <div class="actions">
        <button
          class="btn btn-secondary"
          type="button"
          onclick={() => (sheet = { ...s, seed: null })}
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
    {:else if sheet?.kind === 'column' || sheet?.kind === 'area'}
      {@const s = sheet}
      <h2 id="garden-dialog-title">
        {s.kind === 'column'
          ? `Rozšířit záhon za ${s.price}\u00a0🌰?`
          : `Otevřít ${AREAS[s.area as keyof typeof AREAS]?.accusative ?? ''} za ${s.price}\u00a0🌰?`}
      </h2>
      <div class="actions">
        <button class="btn btn-secondary" type="button" onclick={close} data-testid="garden-no">
          Ne
        </button>
        <button
          class="btn btn-primary"
          type="button"
          onclick={widen}
          disabled={busy}
          data-testid="garden-yes"
        >
          {s.kind === 'column' ? 'Rozšířit' : 'Otevřít'}
        </button>
      </div>
    {:else if sheet?.kind === 'plant' && sheetPlant && sheet.remove}
      <h2 id="garden-dialog-title">
        Vytrhnout {getSeed(sheetPlant.seed)?.accusative ?? 'rostlinku'}? Semínko se nevrátí.
      </h2>
      <div class="actions">
        <button
          class="btn btn-secondary"
          type="button"
          onclick={() => sheet?.kind === 'plant' && (sheet = { ...sheet, remove: false })}
          data-testid="garden-no"
        >
          Ne
        </button>
        <button class="btn btn-primary" type="button" onclick={pullOut} data-testid="garden-yes">
          Vytrhnout
        </button>
      </div>
    {:else if sheet?.kind === 'plant' && sheetPlant}
      {@const seed = getSeed(sheetPlant.seed)}
      {@const ripe = harvestYield(sheetPlant)}
      <span class="big"><PlotPicture plant={sheetPlant} still /></span>
      <h2 id="garden-dialog-title">{plantName(sheetPlant)}</h2>
      <p class="stage" data-testid="garden-stage">{stageText(sheetPlant)}</p>
      <div class="menu">
        {#if ripe > 0 && seed?.produce}
          {#if basketRoom(garden, seed.produce) > 0}
            <button
              class="btn btn-primary btn-block"
              type="button"
              onclick={pick}
              data-testid="garden-harvest"
            >
              🧺 Sklidit {Math.min(ripe, basketRoom(garden, seed.produce))}&nbsp;{PRODUCE[
                seed.produce
              ].emoji}
            </button>
          {:else}
            <p class="note" data-testid="garden-basket-full">
              V košíku je {GARDEN.basketMax}&nbsp;{PRODUCE[seed.produce].emoji}, víc se nevejde.
            </p>
          {/if}
        {/if}
        {#if seed}
          <button
            class="btn btn-secondary btn-block"
            type="button"
            onclick={startMove}
            data-testid="garden-move"
          >
            ↔️ Přesadit
          </button>
        {/if}
        <button
          class="btn btn-secondary btn-block"
          type="button"
          onclick={() => sheet?.kind === 'plant' && (sheet = { ...sheet, remove: true })}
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
    {:else if sheet?.kind === 'basket'}
      {@const p = produceOf(sheet.produce)}
      {@const uses = basketUses(sheet.produce)}
      <h2 id="garden-dialog-title">
        {p.emoji}
        {p.name} · {garden.basket[sheet.produce] ?? 0}
      </h2>
      <div class="menu">
        <button
          class="btn btn-primary btn-block"
          type="button"
          onclick={() => give('owl')}
          data-testid="garden-give-owl"
        >
          🦉 Dát sově
        </button>
        {#if uses.wish}
          <button
            class="btn btn-primary btn-block"
            type="button"
            onclick={() => give('wish')}
            data-testid="garden-give-wish"
          >
            {uses.wish.whoEmoji} Darovat: {uses.wish.who}
          </button>
        {/if}
        {#if uses.food}
          <button
            class="btn btn-secondary btn-block"
            type="button"
            onclick={() => give('feeder')}
            data-testid="garden-give-feeder"
          >
            🐿️ Do krmítka ({getFeederFood(uses.food.id)?.name})
          </button>
        {/if}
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
  </dialog>
</div>

<style>
  .page {
    max-width: 1100px;
    margin: 0 auto;
    padding: 12px 16px 32px;
    color: var(--text);
    --cell: 64px;
    --cell-h: 74px;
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
  @media (max-width: 420px) {
    .top {
      gap: 6px;
    }
    h1 {
      font-size: var(--fs-xl);
    }
    .balance {
      padding: 0 10px;
      font-size: var(--fs-md);
    }
  }
  .note {
    font-size: var(--fs-sm);
    font-weight: 700;
    color: var(--text-light);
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
    .page {
      --cell: 80px;
      --cell-h: 92px;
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
  .care .note,
  .basket {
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
  .sun {
    margin-top: 2px;
  }
  .basket {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px 10px;
  }
  .basket ul {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    list-style: none;
    margin: 0;
    padding: 0;
  }
  .basket .btn {
    min-height: 48px;
    font-size: var(--fs-lg);
  }

  .areas {
    display: flex;
    flex-direction: column;
    gap: 14px;
    min-width: 0;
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
  .first {
    padding: 14px;
    border-radius: var(--radius-lg);
    text-align: center;
    font-weight: 700;
  }

  .area {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .area h2 {
    display: flex;
    align-items: baseline;
    gap: 8px;
  }
  .grade {
    font-family: var(--font-body);
    font-size: var(--fs-sm);
    color: var(--text-light);
  }
  /* The bed and its next column side by side, on phones too (at most 5 columns and the fence). */
  .bed-row {
    display: flex;
    align-items: stretch;
    gap: 6px;
  }
  .bed-box {
    position: relative;
    padding: 8px;
    border-radius: var(--radius-md);
    overflow: hidden;
  }
  .bed {
    position: relative;
    display: grid;
    grid-template-columns: repeat(var(--cols), var(--cell));
    grid-template-rows: repeat(2, var(--cell-h));
    gap: 6px;
    list-style: none;
    margin: 0;
    padding: 0;
  }
  .bed li {
    display: flex;
  }
  .place {
    position: relative;
    width: 100%;
    height: 100%;
    min-height: 48px;
    padding: 4px;
    border-radius: var(--radius-sm);
    border: 2px solid var(--border);
    background: var(--card-solid);
    cursor: pointer;
  }
  .place.plant {
    background: var(--subject-tint);
  }
  /* Moving: where the plant can go, ringed in the subject's ink (where it cannot is .is-off). */
  .place.target {
    outline: 3px solid var(--subject-ring);
    outline-offset: 1px;
  }
  .ripe {
    position: absolute;
    top: 4px;
    right: 4px;
    font-size: 1.1rem;
    line-height: 1;
  }
  /* The next column: as narrow as a bed column, a fence along its top, 🔒 or its price. */
  .fence {
    flex: 0 0 auto;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 2px;
    width: calc(var(--cell) + 8px);
    padding: 18px 2px 6px;
    position: relative;
    border-radius: var(--radius-md);
    border: 2px solid var(--border-strong);
    background: var(--card-solid);
    font-size: var(--fs-sm);
    font-weight: 700;
    color: var(--text-light);
    text-align: center;
  }
  .fence::before {
    content: '';
    position: absolute;
    top: 4px;
    left: 4px;
    right: 4px;
    height: 10px;
    background: repeating-linear-gradient(90deg, transparent 0 6px, var(--border-strong) 6px 10px);
  }
  .fence.open {
    padding-inline: 4px;
  }
  .fence .lock {
    font-size: 1.4rem;
    line-height: 1;
  }
  .price,
  .short {
    white-space: nowrap;
  }
  .short {
    font-size: var(--fs-xs);
  }
  /* The gate in the fence: a primary button, the plus over the price. */
  .widen {
    flex-direction: column;
    gap: 0;
    width: 100%;
    min-height: 64px;
    padding: 4px 2px;
    border-radius: var(--radius-md);
    font-size: var(--fs-sm);
  }
  .widen .plus {
    font-size: 1.6rem;
    line-height: 1;
  }
  .column-rule {
    font-size: var(--fs-sm);
    font-weight: 700;
    color: var(--text-light);
  }
  .offer {
    align-self: flex-start;
  }
  .cancel-move,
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
  .where {
    display: inline-grid;
    grid-template-columns: repeat(var(--cols), 28px);
    grid-template-rows: repeat(2, 28px);
    gap: 4px;
    margin: 4px auto 0;
  }
  .where span {
    border-radius: 6px;
    border: 2px solid var(--border-strong);
    background: var(--card-solid);
  }
  .where .taken {
    border-style: solid;
    background: var(--sunken);
  }
  .where .here {
    border: 2px solid var(--subject-ring);
    background: var(--subject-accent);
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
      --cell: 48px;
      --cell-h: 56px;
    }
    h1 {
      font-size: var(--fs-xl);
    }
    .bed-box {
      padding: 6px;
    }
    .bed {
      gap: 4px;
    }
    .seeds {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
</style>

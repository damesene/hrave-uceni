<script lang="ts">
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import type { PageProps } from './$types';
  import { acornText, acorns, type AcornText as Text } from '#lib/acorns.js';
  import AcornText from '#lib/components/AcornText.svelte';
  import Feedback from '#lib/components/Feedback.svelte';
  import { deviceOffset, localDayAt } from '#lib/economy/days.js';
  import { GARDEN } from '#lib/economy/numbers.js';
  import PlotPicture from '#lib/garden/art/PlotPicture.svelte';
  import ProducePicture from '#lib/garden/art/ProducePicture.svelte';
  import { tick } from 'svelte';
  import ShapePicture from '#lib/garden/art/ShapePicture.svelte';
  import {
    basketRoom,
    canPour,
    fullGrowth,
    harvestYield,
    inBasket,
    kindsAt,
    MOVE_TEXT,
    moveSpots,
    moveTargetAt,
    placeAt,
    plantAt,
    plantKind,
    stage,
    type Plant,
    type PlantMove,
  } from '#lib/garden/garden.js';
  import {
    AREAS,
    areaSeeds,
    CAN_SIZE,
    cellsText,
    FIT_TEXT,
    fitsText,
    FOOTPRINT,
    getSeed,
    PRODUCE,
    SEED_PRICE,
    shapeText,
    type AreaId,
    type Seed,
  } from '#lib/garden/seeds.js';
  import { czechPlural } from '#lib/games/world/clock.js';
  import {
    ANIMALS,
    canFill,
    FEEDING_PLACES,
    foodsAt,
    friendsOf,
    getFood,
    visitsOf,
    type AnimalId,
    type FeedingPlaceId,
    type Food,
  } from '#lib/nest/animals.js';
  import AnimalPicture from '#lib/nest/art/AnimalPicture.svelte';
  import { getItem, unlocked, unlockText } from '#lib/nest/catalogue.js';
  import { hueOf } from '#lib/nest/colors.js';
  import { activeSpells } from '#lib/nest/spells.js';
  import { activeTricks } from '#lib/nest/tricks.js';
  import { emptyNest } from '#lib/nest/state.js';
  import { THANKS } from '#lib/nest/food.js';
  import { askText, DONE_TEXT, VERBS, type VerbKind } from '#lib/nest/verbs.js';
  import { getWish } from '#lib/nest/wishes.js';
  import { TAME_VISITS } from '#lib/economy/numbers.js';
  import { routes } from '#lib/routes.js';
  import { account, buy, changeGarden, type ShopResult } from '#lib/state/account.svelte.js';
  import {
    albumsOf,
    animalsShown,
    areaViews,
    gardenShown,
    homeArea,
    thingsShown,
    thingViews,
    type ThingView,
    wateringIn,
    weedsShown,
    weedSubject,
    wishesShown,
    type AreaView,
  } from '#lib/state/garden.js';
  import { dressedOwl } from '#lib/state/owl-outfit.js';
  import { gardenNews, nestNews } from '#lib/state/yard-news.js';
  import {
    animalsAt,
    isPlaceId,
    placeOfArea,
    PLACES,
    weedAreas,
    type PlaceId,
  } from '#lib/world/places.js';
  import { feedingOpen } from '#lib/world/things.js';
  import World from '#lib/world/World.svelte';

  /**
   * The owl's world (owner, "the owl's world"): the garden's beds with their
   * cans and baskets, the animals' feeding places, the tree with the nest,
   * on one landscape (`World`). Sowing, a column, an area, food at a feeding
   * place and a gift cost acorns (one request each, `buy`, after a confirm);
   * pouring, picking, moving, pulling out and giving from the basket are
   * free (with the next results batch, `changeGarden`). Nothing wilts or
   * dies. Everything shown is the wallet's (synced).
   */
  let { data }: PageProps = $props();

  const garden = $derived(gardenShown());
  const animals = $derived(animalsShown());
  const wishes = $derived(wishesShown());
  const friends = $derived(friendsOf(animals));
  const balance = $derived(account.wallet?.acorns ?? 0);
  const stats = $derived(account.stats ?? { knownWords: 0, knownFacts: 0, games: 0, stickers: 0 });
  const album = $derived(albumsOf(data.byGrade));
  const views = $derived(areaViews(garden, album, data.grade));
  const built = $derived(thingsShown());
  const things = $derived(thingViews(built, garden, stats));
  /**
   * Areas not open, a fence with a lock where each bed will be (the first,
   * Záhonek, says the first game opens it, on any grade).
   */
  const closed = $derived(views.filter((v) => !v.open && v.area && placeOfArea(v.id)));
  const canWater = $derived(wateringIn(data.grade, data.words).length > 0);
  // The day moves on (today's spell ends at midnight): a look each half minute.
  let now = $state(Date.now());
  $effect(() => {
    const tick = setInterval(() => (now = Date.now()), 30_000);
    return () => clearInterval(tick);
  });
  const today = $derived(localDayAt(now, deviceOffset(new Date(now))));
  const nest = $derived(account.wallet?.nest ?? emptyNest());
  /** The home got in the nest, around the owl in her tree; the starter is the tree's own nest. */
  const home = $derived.by(() => {
    const id = nest.placed.home;
    return id && !getItem(id)?.starter ? { id, hue: hueOf(nest, id) } : null;
  });
  let world = $state<ReturnType<typeof World>>();
  const wish = $derived(wishes.open ? (getWish(wishes.open.id) ?? null) : null);

  const query = page.url.searchParams;
  const asked = query.get('place');
  // svelte-ignore state_referenced_locally
  const start: PlaceId = isPlaceId(asked)
    ? asked
    : (placeOfArea(homeArea(garden, data.grade)) ?? 'flowerbed');
  // svelte-ignore state_referenced_locally
  const callout = query.get('filled')
    ? garden.water >= CAN_SIZE
      ? 'Konvička je plná 💧 Přetáhni ji na kytičku.'
      : garden.water > 0
        ? `V konvičce ${drops(garden.water)} 💧 Přetáhni ji na kytičku.`
        : 'Tentokrát žádná kapka. Zkusíme to příště 🌱'
    : null;

  const shown = $derived(
    PLACES.flatMap((p) =>
      animalsAt(p.id, animals, friends, garden, today).map((id) => ({
        id,
        place: p.id,
        friend: friends.includes(id),
      })),
    ),
  );
  const weeds = $derived.by(() => {
    const items = weedsShown(data.grade, data.words);
    const areas = weedAreas(garden);
    return items.flatMap((item, index) => {
      const subject = weedSubject(item);
      const area = areas[index];
      return subject && area
        ? [{ item, href: routes.weed(data.grade, subject, item), area, index }]
        : [];
    });
  });

  let message = $state<{ kind: 'right' | 'info'; text: string } | null>(null);
  let noted = false;
  // What came since this device last showed the world, once the wallet is the API's.
  $effect(() => {
    if (noted || !account.walletLoaded) return;
    noted = true;
    const parts: string[] = [];
    const g = gardenNews(garden);
    if (g?.sunshine) parts.push(`Od minule ${g.sunshine}× zasvítilo sluníčko ☀️`);
    if (g?.newFruit) parts.push('dozrálo ovoce 🧺');
    if (g?.newWeeds) parts.push('vyrostl plevel 🌿');
    const n = nestNews(animals, wishes, account.wallet?.nest.owned ?? []);
    for (const id of n?.tamed ?? []) parts.push(ANIMALS[id].tamed);
    if (!n?.tamed.length) for (const id of n?.arrived ?? []) parts.push(ANIMALS[id].arrived);
    if (n?.opened) parts.push(`${n.opened.who} má přání 💭`);
    if (parts.length && !callout) message = { kind: 'info', text: parts.join(', ') };
  });

  /** Short reactions per area and plant (`col:row`), cleared after a moment. */
  let fx = $state<Record<string, Record<string, string>>>({});
  function react(area: string, plant: Plant, kind: string) {
    const key = `${plant.col}:${plant.row}`;
    fx[area] = { ...fx[area], [key]: kind };
    setTimeout(() => {
      if (fx[area]?.[key] === kind) {
        fx[area] = Object.fromEntries(Object.entries(fx[area]!).filter(([k]) => k !== key));
      }
    }, 900);
  }

  // ---- dialogs ----
  type Sheet =
    | { kind: 'sow'; area: string; col: number; row: number; seed: Seed | null }
    | { kind: 'plant'; area: string; col: number; row: number; remove: boolean }
    | { kind: 'confirm'; verb: VerbKind; ask: Text; run: () => Promise<ShopResult> }
    | { kind: 'basket'; produce: string | null }
    | { kind: 'feeding'; place: FeedingPlaceId }
    | { kind: 'wish' }
    | { kind: 'locked'; text: string };
  let sheet = $state<Sheet | null>(null);
  let dialog = $state<HTMLDialogElement>();
  let busy = $state(false);
  /**
   * The plant being moved: by its menu's Přesadit until a place is tapped
   * twice (the first tap a preview), or carried by a drag (`drag`).
   */
  let moving = $state<{ area: string; plant: Plant; drag: boolean } | null>(null);
  /** Where it would go and who makes room (`moveTargetAt`). */
  let preview = $state<{ col: number; row: number; moves: PlantMove[] } | null>(null);
  /** Why the last tapped place cannot take it. */
  let refused = $state<string | null>(null);

  const plantOf = (area: string, col: number, row: number): Plant | undefined => {
    const a = garden.areas[area];
    return a ? a.plants[plantAt(a, col, row)] : undefined;
  };
  const sheetPlant = $derived(
    sheet?.kind === 'plant' ? plantOf(sheet.area, sheet.col, sheet.row) : undefined,
  );
  /** The plant whose menu is open, framed in its bed. */
  const selected = $derived(
    sheet?.kind === 'plant' && sheetPlant ? { area: sheet.area, plant: sheetPlant } : null,
  );
  /** Whether the moved plant can go anywhere at all. */
  const canGo = $derived(
    moving ? moveSpots(garden, moving.area, moving.plant.col, moving.plant.row).length > 0 : true,
  );
  const basket = $derived(Object.entries(garden.basket).filter(([, n]) => n > 0));
  const produceName = (id: string) => PRODUCE[id as keyof typeof PRODUCE]?.name ?? id;

  function drops(n: number) {
    return `${n}\u00a0${czechPlural(n, ['kapka', 'kapky', 'kapek'])}`;
  }
  function stageText(plant: Plant): string {
    const s = stage(plant);
    if (s === 'grown') return plantKind(plant) === 'flower' ? 'Kvete 🌸' : 'V plné kráse ✨';
    const now = s === 'seed' ? 'Semínko v zemi' : s === 'sprout' ? 'Klíček' : 'Roste';
    const left = fullGrowth({ kind: plantKind(plant) }) - plant.growth;
    return `${now} · ještě ${drops(left)}`;
  }

  function open(next: Sheet) {
    message = null;
    sheet = next;
    if (!dialog?.open) dialog?.showModal();
  }
  function close() {
    dialog?.close();
    sheet = null;
  }
  function notNow(result: ShopResult) {
    return {
      kind: 'info' as const,
      text:
        !result.ok && result.reason === 'short'
          ? 'Na to ještě nemáš dost žaludů.'
          : 'Teď to nejde, zkus to za chvilku.',
    };
  }
  /** A confirm for spending acorns: the kind's verb and its question (`verbs.ts`). */
  function confirm(verb: VerbKind, what: string, price: number, run: () => Promise<ShopResult>) {
    open({ kind: 'confirm', verb, ask: askText(verb, what, price), run });
  }
  async function yes() {
    const s = sheet;
    close();
    if (s?.kind !== 'confirm' || busy) return;
    busy = true;
    const result = await s.run();
    busy = false;
    message = result.ok ? { kind: 'right', text: DONE_TEXT[s.verb] } : notNow(result);
  }

  // ---- the beds ----
  function onplant(area: string, plant: Plant, how: 'tap' | 'drag'): 'poured' | 'other' {
    if (how === 'tap' && moving) {
      moveTo(area, plant.col, plant.row);
      return 'other';
    }
    // A tap (or Enter) always opens the plant's menu; only the carried can pours by itself.
    if (how === 'tap') {
      open({ kind: 'plant', area, col: plant.col, row: plant.row, remove: false });
      return 'other';
    }
    return pour(area, plant) ? 'poured' : 'other';
  }

  /** One drop from the can on the plant (free, with the next batch), if it can take one. */
  function pour(area: string, plant: Plant): boolean {
    if (!canPour(garden, area, plant.col, plant.row).ok) return false;
    changeGarden(data.grade, 'pour', { area, col: plant.col, row: plant.row });
    react(area, plant, 'pour');
    message = null;
    return true;
  }
  /** The menu's Zalít: a drop, and the can flies over to the plant and home. */
  function pourFromMenu() {
    const s = sheet;
    const p = sheetPlant;
    close();
    if (s?.kind !== 'plant' || !p) return;
    if (pour(s.area, p)) world?.visit(s.area, p);
  }

  function oncell(area: string, col: number, row: number) {
    if (moving) return moveTo(area, col, row);
    open({ kind: 'sow', area, col, row, seed: null });
  }

  function onfruit(area: string, plant: Plant) {
    const seed = getSeed(plant.seed);
    if (!seed?.produce) return;
    const n = Math.min(harvestYield(plant), basketRoom(garden, seed.produce));
    if (n <= 0) {
      message = {
        kind: 'info',
        text: `V košíku je ${GARDEN.basketMax}× ${produceName(seed.produce).toLocaleLowerCase('cs')}, víc se nevejde.`,
      };
      return;
    }
    changeGarden(data.grade, 'harvest', { area, col: plant.col, row: plant.row });
    message = {
      kind: 'right',
      text: `Do košíku: ${n}× ${produceName(seed.produce).toLocaleLowerCase('cs')} 🧺`,
    };
  }

  function oncolumn(view: AreaView) {
    if (view.column.kind === 'locked')
      return open({ kind: 'locked', text: `Další sloupeček: ${view.column.text}` });
    if (view.column.kind !== 'buy') return;
    const price = view.column.price;
    if (balance < price)
      return (message = {
        kind: 'info',
        text: `Další sloupeček za ${price} žaludů. Ještě nasbírej ${price - balance}.`,
      });
    confirm('column', 'záhon', price, () => buy(data.grade, 'column', { area: view.id }, album));
  }

  function onarea(view: AreaView) {
    if (view.offer?.kind === 'locked') return open({ kind: 'locked', text: view.offer.text });
    if (view.offer?.kind !== 'buy') return;
    const price = view.offer.price;
    if (balance < price)
      return (message = {
        kind: 'info',
        text: `Otevře se za ${price} žaludů. Ještě nasbírej ${price - balance}.`,
      });
    confirm('area', AREAS[view.id as AreaId].accusative, price, () =>
      buy(data.grade, 'area', { area: view.id }, album),
    );
  }

  /** While moving: whether a tap on a cell moves the plant there, or why not. */
  function target(area: string, col: number, row: number) {
    if (!moving || moving.area !== area) return null;
    const m = moving.plant;
    const there = plantOf(area, col, row);
    if (there && there.col === m.col && there.row === m.row) return null;
    const t = moveTargetAt(garden, area, m.col, m.row, col, row);
    return t.ok ? { ok: true as const } : { ok: false as const, text: refusal(t.reason) };
  }
  const refusal = (reason: keyof typeof MOVE_TEXT | 'none') =>
    MOVE_TEXT[reason === 'none' ? 'outside' : reason];
  const inBlock = (b: { col: number; row: number }, plant: Plant, col: number, row: number) => {
    const fp = FOOTPRINT[plantKind(plant)];
    return col >= b.col && col < b.col + fp.cols && row >= b.row && row < b.row + fp.rows;
  };

  /**
   * A tap while moving: on the plant itself it stays; on a place it can go
   * the first tap shows where everything would go, a second tap on that
   * block moves it; elsewhere it says why not.
   */
  function moveTo(area: string, col: number, row: number) {
    const m = moving!;
    if (area !== m.area) {
      cancelMove();
      message = { kind: 'info', text: 'Přesadit jde jen na tomhle záhonu.' };
      return;
    }
    if (inBlock(m.plant, m.plant, col, row)) return cancelMove();
    if (preview && inBlock(preview, m.plant, col, row)) return commitMove(area, m.plant, preview);
    const to = moveTargetAt(garden, area, m.plant.col, m.plant.row, col, row);
    preview = to.ok ? { col: to.col, row: to.row, moves: to.moves } : null;
    refused = to.ok ? null : refusal(to.reason);
  }

  function commitMove(
    area: string,
    plant: Plant,
    to: { col: number; row: number; moves: PlantMove[] },
  ) {
    const others = to.moves.length - 1;
    cancelMove();
    changeGarden(data.grade, 'move-plant', {
      area,
      col: plant.col,
      row: plant.row,
      toCol: to.col,
      toRow: to.row,
    });
    message = {
      kind: 'right',
      text:
        others === 0
          ? 'Přesazeno 🌱'
          : others === 1
            ? 'Přesazeno 🌱 Jedna rostlinka se posunula.'
            : 'Přesazeno 🌱 Ostatní rostlinky se posunuly.',
    };
  }

  function cancelMove() {
    moving = null;
    preview = null;
    refused = null;
    message = null;
  }

  async function startMove() {
    const s = sheet;
    close();
    const p = s?.kind === 'plant' ? plantOf(s.area, s.col, s.row) : undefined;
    if (s?.kind !== 'plant' || !p) return;
    cancelMove();
    moving = { area: s.area, plant: p, drag: false };
    // The keyboard goes on from the first place it can go (the world does not pan for it).
    await tick();
    document
      .querySelector<HTMLElement>(`[data-testid^="garden-spot-${s.area}-"][data-target="ok"]`)
      ?.focus({ preventScroll: true });
  }

  /** A plant carried by a drag: the same places and preview as tapping; let go on one, it moves. */
  function onplantdrag(
    area: string,
    plant: Plant,
    step: 'start' | 'over' | 'drop',
    cell: { col: number; row: number } | null,
  ) {
    if (step === 'start') {
      if (sheet) close();
      cancelMove();
      moving = { area, plant, drag: true };
      return;
    }
    const to =
      cell && !inBlock(plant, plant, cell.col, cell.row)
        ? moveTargetAt(garden, area, plant.col, plant.row, cell.col, cell.row)
        : null;
    if (step === 'over') {
      preview = to?.ok ? { col: to.col, row: to.row, moves: to.moves } : null;
      return;
    }
    if (to?.ok) commitMove(area, plant, to);
    else cancelMove();
  }

  /** What the bar says while moving. */
  const moveHint = $derived.by(() => {
    if (!moving) return '';
    const others = (preview?.moves.length ?? 1) > 1;
    if (moving.drag)
      return preview
        ? others
          ? 'Pusť a rostlinky se posunou.'
          : 'Pusť a přesadí se.'
        : 'Pusť ji na zeleném políčku.';
    if (!canGo) return 'Teď ji není kam přesadit.';
    if (refused) return `${refused} Ťukni na zelené políčko.`;
    if (preview)
      return others
        ? 'Ťukni ještě jednou a rostlinky se posunou.'
        : 'Ťukni ještě jednou a přesadí se.';
    return 'Ťukni na zelené políčko.';
  });
  function onkeydown(e: KeyboardEvent) {
    if (e.key === 'Escape' && moving && !dialog?.open) {
      e.preventDefault();
      cancelMove();
    }
  }

  function pullOut() {
    const s = sheet;
    close();
    if (s?.kind !== 'plant') return;
    changeGarden(data.grade, 'remove-plant', { area: s.area, col: s.col, row: s.row });
    message = { kind: 'right', text: 'Místo je volné.' };
  }

  /** What fits at the tapped cell, as a size ("2 políčka · celý sloupeček"). */
  const fitsHere = (s: Extract<Sheet, { kind: 'sow' }>) =>
    fitsText(kindsAt(garden, s.area, s.col, s.row)) ?? 'nic';
  /** Where a seed goes from the tapped cell, or null (its shape does not fit there). */
  const where = (s: Extract<Sheet, { kind: 'sow' }>, seed: Seed) =>
    placeAt(garden, s.area, seed.id, s.col, s.row);
  function seedState(s: Extract<Sheet, { kind: 'sow' }>, seed: Seed) {
    if (!where(s, seed)) return 'nofit';
    return balance < SEED_PRICE[seed.kind] ? 'short' : 'ok';
  }
  function sow(s: Extract<Sheet, { kind: 'sow' }>, seed: Seed) {
    const at = where(s, seed);
    if (!at) return;
    confirm('seed', seed.accusative, SEED_PRICE[seed.kind], () =>
      buy(data.grade, 'seed', { seed: seed.id, area: s.area, ...at }, album),
    );
  }

  // ---- the can ----
  function oncan() {
    if (garden.water <= 0) {
      if (canWater) void goto(routes.gardenWater(data.grade));
      else message = { kind: 'info', text: 'Až si zahraješ, bude čím zalévat 🌱' };
      return;
    }
    message = {
      kind: 'info',
      text: 'Přetáhni konvičku na kytičku, nebo ťukni na kytičku a vyber Zalít 💧',
    };
  }

  // ---- the basket, the feeding places, the animals, the wish ----
  function basketUses(produce: string) {
    const w = wish?.gift.produce?.includes(produce as never) ? wish : null;
    const foods = Object.keys(FEEDING_PLACES).flatMap((place) =>
      feedingOpen(built, place as FeedingPlaceId) && canFill(animals, place as FeedingPlaceId)
        ? foodsAt(place as FeedingPlaceId).filter((f) => f.produce?.includes(produce as never))
        : [],
    );
    return { wish: w, foods };
  }
  function give(produce: string, to: 'owl' | 'wish' | Food) {
    close();
    if (to === 'owl') {
      changeGarden(data.grade, 'give-fruit', { fruit: produce });
      message = { kind: 'right', text: `Sova: ${THANKS}` };
    } else if (to === 'wish' && wish) {
      changeGarden(data.grade, 'basket-gift', { wish: wish.id });
      message = { kind: 'right', text: `${wish.joy} 💛 Nová nálepka v albu 📒` };
    } else if (typeof to === 'object') {
      changeGarden(data.grade, 'basket-feeder', { food: to.id });
      message = {
        kind: 'right',
        text: `${DONE_TEXT.feeder} ${FEEDING_PLACES[to.place].name}: kdo přijde po další hře? 👀`,
      };
    }
  }
  function foodState(f: Food) {
    if (!canFill(animals, f.place)) return 'full';
    if (!unlocked(f.unlock, stats)) return 'locked';
    return balance < f.price ? 'short' : 'ok';
  }
  function pourFood(f: Food) {
    confirm('feeder', f.accusative, f.price, () => buy(data.grade, 'feeder', { food: f.id }));
  }
  /** A thing of the world: built (the hive says what it does), locked (why), or to build. */
  function onthing(view: ThingView) {
    const { thing, offer } = view;
    if (offer.kind === 'open') {
      if (view.id === 'beehive')
        message = { kind: 'info', text: 'Včelky opylují louku a nosí med do košíku 🍯' };
      return;
    }
    if (offer.kind === 'locked') return open({ kind: 'locked', text: offer.text });
    const price = offer.price;
    if (balance < price)
      return (message = {
        kind: 'info',
        text: `${thing.name} za ${price} žaludů. Ještě nasbírej ${price - balance}.`,
      });
    confirm('build', thing.accusative, price, () => buy(data.grade, 'build', { thing: view.id }));
  }

  function onanimal(id: AnimalId) {
    const a = ANIMALS[id];
    const n = visitsOf(animals, id);
    message = friends.includes(id)
      ? { kind: 'info', text: a.tamed }
      : { kind: 'info', text: `${a.name}: ${n} z ${TAME_VISITS} návštěv. Pak bude kamarád 💛` };
  }
  function giftWish() {
    if (!wish) return;
    confirm('gift', wish.gift.accusative, wish.gift.price, () =>
      buy(data.grade, 'gift', { wish: wish.id }),
    );
  }
</script>

<svelte:head>
  <title>Hravé učení: u sovy</title>
</svelte:head>

<svelte:window {onkeydown} />

<div class="page" data-subject="world" data-testid="garden">
  <div class="message" class:moving={!!moving} aria-live="polite">
    {#if moving}
      {@const seed = getSeed(moving.plant.seed)!}
      <div class="movebar glass" data-testid="garden-movebar">
        <span class="movebar-pic" aria-hidden="true">
          <PlotPicture plant={{ ...moving.plant, growth: 99, produce: 0 }} still />
        </span>
        <span class="movebar-text">
          <b>Přesazuješ: {seed.name}</b>
          <span data-testid="garden-move-hint">{moveHint}</span>
        </span>
        {#if !moving.drag}
          <button
            class="btn btn-secondary"
            type="button"
            onclick={cancelMove}
            data-testid="garden-move-cancel"
          >
            Zrušit
          </button>
        {/if}
      </div>
    {:else if message}
      <Feedback kind={message.kind} text={message.text} testid="garden-message" />
    {/if}
  </div>

  <World
    bind:this={world}
    {home}
    spells={activeSpells(nest, today)}
    sky={nest.placed.sky ?? null}
    tricks={account.walletLoaded ? activeTricks(nest.tricks) : []}
    {garden}
    {animals}
    {shown}
    {wish}
    views={views.filter((v) => v.open)}
    {balance}
    worn={dressedOwl()}
    {weeds}
    {start}
    {callout}
    {fx}
    {moving}
    {selected}
    {preview}
    {target}
    nestHref={routes.nest(data.grade)}
    friendsHref={routes.friends(data.grade)}
    {onplant}
    {oncell}
    {onplantdrag}
    {onfruit}
    {oncolumn}
    onbasket={() => open({ kind: 'basket', produce: null })}
    {oncan}
    onfeeding={(place) => open({ kind: 'feeding', place })}
    {onanimal}
    onwish={() => open({ kind: 'wish' })}
    {closed}
    {onarea}
    {things}
    {onthing}
  />

  <dialog
    bind:this={dialog}
    class="sheet glass"
    aria-labelledby="garden-dialog-title"
    onclose={() => (sheet = null)}
    data-testid="garden-dialog"
  >
    {#if sheet?.kind === 'sow'}
      {@const s = sheet}
      <h2 id="garden-dialog-title">Co zasadit?</h2>
      <p class="fits" data-testid="garden-fits">Sem se vejde: <b>{fitsHere(s)}</b></p>
      <ul class="seeds">
        {#each areaSeeds(s.area as AreaId) as seed (seed.id)}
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
              <span class="shape" data-testid="garden-footprint-{seed.id}">
                <ShapePicture kind={seed.kind} columns={2} label={FIT_TEXT[seed.kind]} />
                {cellsText(seed.kind)}
              </span>
              <AcornText text={acornText`${acorns(SEED_PRICE[seed.kind])}`} />
            </span>
            {#if state === 'ok'}
              <button
                class="btn btn-primary btn-sm btn-block"
                type="button"
                onclick={() => sow(s, seed)}
                data-testid="garden-pick-{seed.id}"
              >
                {VERBS.seed}
              </button>
            {:else if state === 'short'}
              <span class="note">
                <span>
                  <AcornText
                    text={acornText`Ještě nasbírej ${acorns(SEED_PRICE[seed.kind] - balance)}`}
                  />
                </span>
              </span>
            {:else}
              <span class="note">🚫 Sem se nevejde. {FIT_TEXT[seed.kind]}</span>
            {/if}
          </li>
        {/each}
      </ul>
      <div class="actions">
        <button class="btn btn-secondary" type="button" onclick={close} data-testid="garden-cancel">
          Zavřít
        </button>
      </div>
    {:else if sheet?.kind === 'confirm'}
      <h2 id="garden-dialog-title"><AcornText text={sheet.ask} /></h2>
      <div class="actions">
        <button class="btn btn-secondary" type="button" onclick={close} data-testid="garden-no">
          Ne
        </button>
        <button
          class="btn btn-primary"
          type="button"
          onclick={yes}
          disabled={busy}
          data-testid="garden-yes"
        >
          {VERBS[sheet.verb]}
        </button>
      </div>
    {:else if sheet?.kind === 'locked'}
      <h2 id="garden-dialog-title">🔒 {sheet.text}</h2>
      <div class="actions">
        <button class="btn btn-secondary" type="button" onclick={close} data-testid="garden-cancel">
          Zavřít
        </button>
      </div>
    {:else if sheet?.kind === 'plant' && sheetPlant && sheet.remove}
      <h2 id="garden-dialog-title">
        Vytrhnout {getSeed(sheetPlant.seed)!.accusative}? Semínko se nevrátí.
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
      {@const s = sheet}
      {@const seed = getSeed(sheetPlant.seed)!}
      <span class="big"><PlotPicture plant={sheetPlant} still /></span>
      <h2 id="garden-dialog-title">{seed.name}</h2>
      <p class="stage" data-testid="garden-stage">{stageText(sheetPlant)}</p>
      <p class="takes" data-testid="garden-takes">
        <ShapePicture kind={plantKind(sheetPlant)} />
        <span>Zabírá <b>{shapeText(plantKind(sheetPlant))}</b></span>
      </p>
      <div class="menu">
        {#if canPour(garden, s.area, sheetPlant.col, sheetPlant.row).ok}
          <button
            class="btn btn-primary btn-block"
            type="button"
            onclick={pourFromMenu}
            data-testid="garden-pour"
          >
            💧 Zalít
          </button>
        {:else if stage(sheetPlant) !== 'grown' && garden.water <= 0}
          {#if canWater}
            <a
              class="btn btn-primary btn-block"
              href={routes.gardenWater(data.grade)}
              data-testid="garden-water"
            >
              💧 Naplnit konvičku
            </a>
          {:else}
            <p class="note">Až si zahraješ, bude čím zalévat 🌱</p>
          {/if}
        {/if}
        {#if harvestYield(sheetPlant) > 0 && seed.produce}
          <button
            class="btn btn-primary btn-block"
            type="button"
            onclick={() => (close(), onfruit(s.area, sheetPlant!))}
            data-testid="garden-harvest"
          >
            🧺 Utrhnout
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
          onclick={() => (sheet = { ...s, remove: true })}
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
      {@const s = sheet}
      <h2 id="garden-dialog-title">🧺 Košík</h2>
      {#if !basket.length}
        <p class="note">Košík je prázdný. Ovoce a zeleninu utrhneš ťuknutím na rostlinku.</p>
      {:else if !s.produce}
        <ul class="produce">
          {#each basket as [id, n] (id)}
            <li>
              <button
                type="button"
                class="btn btn-secondary produce-pick"
                onclick={() => (sheet = { kind: 'basket', produce: id })}
                aria-label="{produceName(id)}: {n}"
                data-testid="garden-produce-{id}"
                data-count={n}
              >
                <span class="pic" aria-hidden="true"><ProducePicture {id} /></span>
                <span aria-hidden="true">{n}</span>
              </button>
            </li>
          {/each}
        </ul>
      {:else}
        {@const id = s.produce}
        {@const uses = basketUses(id)}
        <p class="picked">
          <span class="pic" aria-hidden="true"><ProducePicture {id} /></span>
          {produceName(id)} · {garden.basket[id] ?? 0}
        </p>
        <div class="menu">
          <button
            class="btn btn-primary btn-block"
            type="button"
            onclick={() => give(id, 'owl')}
            data-testid="garden-give-owl"
          >
            🦉 {VERBS.food}
          </button>
          {#if uses.wish}
            <button
              class="btn btn-primary btn-block"
              type="button"
              onclick={() => give(id, 'wish')}
              data-testid="garden-give-wish"
            >
              {VERBS.gift}: {uses.wish.who}
            </button>
          {/if}
          {#each uses.foods as f (f.id)}
            <button
              class="btn btn-secondary btn-block"
              type="button"
              onclick={() => give(id, f)}
              data-testid="garden-give-{f.place}"
            >
              {VERBS.feeder}
              {FEEDING_PLACES[f.place].into}
            </button>
          {/each}
        </div>
      {/if}
      <div class="actions">
        <button class="btn btn-quiet" type="button" onclick={close} data-testid="garden-cancel">
          Zavřít
        </button>
      </div>
    {:else if sheet?.kind === 'feeding'}
      {@const place = sheet.place}
      {@const food = animals.food[place] ? getFood(animals.food[place]!) : undefined}
      <h2 id="garden-dialog-title">{FEEDING_PLACES[place].name}</h2>
      {#if food}
        <p class="note" data-testid="garden-feeding-full">
          Je tu {food.name.toLocaleLowerCase('cs')}. Po další hře přijde {ANIMALS[
            food.animal
          ].name.toLocaleLowerCase('cs')} 👀
        </p>
      {/if}
      <ul class="foods">
        {#each foodsAt(place) as f (f.id)}
          {@const state = foodState(f)}
          {@const n = visitsOf(animals, f.animal)}
          <li class="food" data-testid="garden-food-{f.id}" data-state={state}>
            <span class="animal" aria-hidden="true"><AnimalPicture id={f.animal} still /></span>
            <span class="food-name">{f.name}</span>
            <span class="who">
              {ANIMALS[f.animal].name}:
              {friends.includes(f.animal) ? 'kamarád 💛' : `${n} z ${TAME_VISITS}`}
            </span>
            {#if state === 'ok'}
              <button
                class="btn btn-primary btn-sm btn-block"
                type="button"
                onclick={() => pourFood(f)}
                data-testid="garden-pour-{f.id}"
              >
                {VERBS.feeder} · <AcornText text={acornText`${acorns(f.price)}`} />
              </button>
            {:else if state === 'short'}
              <span class="note">
                <span>
                  <AcornText text={acornText`Ještě nasbírej ${acorns(f.price - balance)}`} />
                </span>
              </span>
            {:else if state === 'locked'}
              <span class="note">🔒 {unlockText(f.unlock)}</span>
            {/if}
          </li>
        {/each}
      </ul>
      <div class="actions">
        <button class="btn btn-quiet" type="button" onclick={close} data-testid="garden-cancel">
          Zavřít
        </button>
      </div>
    {:else if sheet?.kind === 'wish' && wish}
      {@const fromBasket = wish.gift.produce ? inBasket(garden, wish.gift.produce) : null}
      <span class="big" aria-hidden="true"><AnimalPicture id={wish.friend} still /></span>
      <h2 id="garden-dialog-title">{wish.text}</h2>
      <div class="menu">
        {#if fromBasket}
          <button
            class="btn btn-primary btn-block"
            type="button"
            onclick={() => give(fromBasket, 'wish')}
            data-testid="garden-wish-basket"
          >
            {VERBS.gift} z košíku
          </button>
        {/if}
        <button
          class="btn btn-secondary btn-block"
          type="button"
          onclick={giftWish}
          disabled={balance < wish.gift.price}
          data-testid="garden-wish-buy"
        >
          <AcornText text={acornText`${VERBS.gift} za ${acorns(wish.gift.price)}`} />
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
  </dialog>
</div>

<style>
  .page {
    position: relative;
    color: var(--text);
  }
  .message {
    position: absolute;
    z-index: 30;
    top: 56px;
    left: 50%;
    transform: translateX(-50%);
    width: max-content;
    max-width: min(92%, 560px);
    pointer-events: none;
  }
  .message :global(*) {
    pointer-events: auto;
  }
  .note {
    font-size: var(--fs-sm);
    font-weight: 700;
    color: var(--text-light);
  }
  /* Centred in the window under the header (56px), never over it (a global reset drops the dialog's own auto margin). */
  .sheet {
    inset: calc(56px + 12px) 0 12px;
    margin: auto;
    max-width: min(92vw, 520px);
    max-height: calc(100svh - 56px - 24px);
    padding: 18px;
    border-radius: var(--radius-lg);
    color: var(--text);
  }
  .sheet::backdrop {
    background: rgb(15 23 42 / 0.35);
  }
  h2 {
    font-family: var(--font-display);
    font-size: var(--fs-xl);
    line-height: 1.25;
    margin: 0 0 12px;
    text-align: center;
  }
  .actions {
    display: flex;
    justify-content: center;
    gap: 10px;
    margin-top: 14px;
  }
  .menu {
    display: grid;
    gap: 8px;
  }
  .seeds,
  .foods {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
    gap: 10px;
    padding: 0;
    margin: 0;
    list-style: none;
  }
  .seed,
  .food {
    display: grid;
    gap: 4px;
    justify-items: center;
    padding: 10px;
    border-radius: var(--radius-md);
    background: var(--card-solid);
    border: 1px solid var(--border);
    text-align: center;
  }
  .seed-picture,
  .animal {
    width: 72px;
    height: 72px;
  }
  .seed-name,
  .food-name {
    font-weight: 800;
  }
  .seed-kind,
  .who {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: var(--fs-sm);
    font-weight: 700;
    color: var(--text-light);
  }
  .seed-kind {
    flex-wrap: wrap;
    justify-content: center;
  }
  .shape {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    white-space: nowrap;
  }
  .shape :global(svg) {
    width: 26px;
    height: auto;
  }
  .fits {
    text-align: center;
    margin: -6px 0 10px;
  }
  .takes {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
    margin: -4px 0 12px;
    font-size: var(--fs-sm);
  }
  /* While moving: what is moved, what to do, and the way out. */
  .message.moving {
    width: min(92%, 440px);
  }
  .movebar {
    display: flex;
    align-items: center;
    gap: 10px;
    width: 100%;
    padding: 8px 10px;
    border-radius: var(--radius-md);
    text-align: left;
    font-size: var(--fs-sm);
    line-height: 1.3;
  }
  .movebar-pic {
    flex: none;
    width: 44px;
    height: 44px;
  }
  .movebar-text {
    display: grid;
    flex: 1;
  }
  .big {
    display: block;
    width: 110px;
    height: 110px;
    margin: 0 auto 6px;
  }
  .stage {
    text-align: center;
    font-weight: 700;
    color: var(--text-light);
    margin: 0 0 12px;
  }
  .produce {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 8px;
    padding: 0;
    margin: 0;
    list-style: none;
  }
  .produce-pick {
    gap: 6px;
  }
  .pic {
    display: inline-block;
    width: 30px;
    height: 36px;
    vertical-align: middle;
  }
  .picked {
    text-align: center;
    font-weight: 800;
    margin: 0 0 12px;
  }
</style>

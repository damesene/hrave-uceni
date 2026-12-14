<script lang="ts">
  import { page } from '$app/state';
  import type { PageProps } from './$types';
  import { acornText, acorns, type AcornText as Text } from '#lib/acorns.js';
  import AcornText from '#lib/components/AcornText.svelte';
  import ChoiceList from '#lib/components/ChoiceList.svelte';
  import ChoiceRow from '#lib/components/ChoiceRow.svelte';
  import Feedback from '#lib/components/Feedback.svelte';
  import Dialog from '#lib/components/Sheet.svelte';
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
    gamesToFruit,
    pickedWhole,
    inBasket,
    kindsAt,
    MOVE_TEXT,
    moveSpots,
    moveTargetAt,
    placeAt,
    plantAt,
    plantKind,
    stage,
    cellKey,
    weedAt,
    weeded,
    type Plant,
    type PlantMove,
  } from '#lib/garden/garden.js';
  import Weed from '#lib/garden/art/Weed.svelte';
  import WateringCan from '#lib/garden/art/WateringCan.svelte';
  import {
    AREAS,
    areaSeeds,
    CAN_SIZE,
    cellsText,
    FIT_TEXT,
    fitsText,
    FOOTPRINT,
    getSeed,
    growText,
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
  import { getItem } from '#lib/nest/catalogue.js';
  import { hueOf } from '#lib/nest/colors.js';
  import { activeSpells } from '#lib/nest/spells.js';
  import { activeTricks } from '#lib/nest/tricks.js';
  import { emptyNest } from '#lib/nest/state.js';
  import { owlEats, THANKS } from '#lib/nest/food.js';
  import { askText, BASKET_VERBS, DONE_TEXT, VERBS, type VerbKind } from '#lib/nest/verbs.js';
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
  import { animalsAt, isPlaceId, placeOfArea, PLACES, type PlaceId } from '#lib/world/places.js';
  import { feedingOpen, HIVE_AREA, HIVE_PRODUCE, hiveBuilt } from '#lib/world/things.js';
  import Beehive from '#lib/world/art/Beehive.svelte';
  import World from '#lib/world/World.svelte';

  /**
   * The owl's world (owner, "the owl's world"): the garden's beds with their
   * cans and baskets, the animals' feeding places, the tree with the nest,
   * on one landscape (`World`). Sowing, a column, an area and a thing to
   * build cost acorns (one request each, `buy`, after a confirm); pouring,
   * picking, moving, pulling out and giving from the basket are free (with
   * the next results batch, `changeGarden`). Food is never bought (owner,
   * 2026-12-14): the owl, the feeding places and the wishes get it from the
   * basket. Nothing wilts or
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
      ? 'Konvička je plná 💧 Přetáhni ji na rostlinku.'
      : garden.water > 0
        ? `V konvičce ${drops(garden.water)} 💧 Přetáhni ji na rostlinku.`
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
  const weeds = $derived.by(() =>
    weedsShown(data.grade, data.words).flatMap((w) => {
      const subject = weedSubject(w.item);
      return subject ? [{ ...w, href: routes.weed(data.grade, subject, w.key) }] : [];
    }),
  );

  let message = $state<{ kind: 'right' | 'info'; text: string } | null>(null);
  let noted = false;
  // What came since this device last showed the world, once the wallet is the API's.
  $effect(() => {
    if (noted || !account.walletLoaded) return;
    noted = true;
    const parts: string[] = [];
    const g = gardenNews(garden);
    if (g?.sunshine) parts.push(`Od minule ${g.sunshine}× zasvítilo sluníčko ☀️`);
    if (g?.newFruit) parts.push('dozrála úroda 🧺');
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
    | { kind: 'basket' }
    | { kind: 'feeding'; place: FeedingPlaceId }
    | { kind: 'wish' }
    | { kind: 'hive' }
    | { kind: 'weed'; key: string }
    | { kind: 'water' }
    | { kind: 'locked'; text: string };
  let sheet = $state<Sheet | null>(null);
  let dialog = $state<Dialog>();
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
  /** Owner, 2026-12-14: never "Kvete"; grown with produce it bears a crop. */
  function stageText(plant: Plant): string {
    const s = stage(plant);
    if (s === 'grown') return harvestYield(plant) > 0 ? 'Nese úrodu 🧺' : 'Je v plné kráse ✨';
    const now = s === 'seed' ? 'Semínko v zemi' : s === 'sprout' ? 'Klíček' : 'Roste';
    const left = fullGrowth({ kind: plantKind(plant) }) - plant.growth;
    return `${now} · ještě ${drops(left)}`;
  }

  /**
   * The plant menu's harvest line when there is nothing to pick (owner,
   * 2026-12-14): a tree or bush grown says in how many games its crop ripens,
   * anything else that it is picked once grown.
   */
  function harvestNote(area: string, plant: Plant): string {
    if (pickedWhole(plant) || stage(plant) !== 'grown') return 'Až vyroste, půjde sklidit';
    const hive = hiveBuilt(built) ? { area: HIVE_AREA } : null;
    const n = gamesToFruit(garden, area, hive);
    return `Úroda dozraje za ${n}\u00a0${czechPlural(n, ['hru', 'hry', 'her'])}`;
  }

  function open(next: Sheet) {
    message = null;
    sheet = next;
    dialog?.open();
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
    // A weed in the cell: it must go first (owner, 2026-12-14).
    if (weedAt(garden, area, col, row) >= 0) return onweed(cellKey({ area, col, row }));
    open({ kind: 'sow', area, col, row, seed: null });
  }

  /** A weed tapped: what pulls it, then its question (owner, 2026-12-14: never at once). */
  function onweed(key: string) {
    const weed = weeds.find((w) => w.key === key);
    if (weed) open({ kind: 'weed', key });
    else message = { kind: 'info', text: 'Až si zahraješ, půjde plevel vytrhnout 🌿' };
  }
  const weedHref = (key: string) => weeds.find((w) => w.key === key)?.href;

  /** The menu's Sklidit: the plant read before the menu closes (it is the menu's). */
  function harvestFromMenu(area: string, plant: Plant) {
    close();
    onfruit(area, plant);
  }

  function onfruit(area: string, plant: Plant) {
    const seed = getSeed(plant.seed);
    if (!seed?.produce) return;
    if (weeded(garden, area, plant)) {
      message = { kind: 'info', text: WEEDED };
      return;
    }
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
    if (e.key === 'Escape' && moving && !sheet) {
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
  /** What a weeded plant says instead of its water and harvest (owner, 2026-12-14). */
  const WEEDED = 'Nejdřív vytrhni plevel 🌿';

  function oncan() {
    if (garden.water <= 0) {
      if (canWater) open({ kind: 'water' });
      else message = { kind: 'info', text: 'Až si zahraješ, bude čím zalévat 🌱' };
      return;
    }
    message = {
      kind: 'info',
      text: 'Přetáhni konvičku na rostlinku, nebo ťukni na rostlinku a vyber Zalít 💧',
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
      changeGarden(data.grade, 'basket-food', { produce, to: 'owl' });
      message = { kind: 'right', text: `Sova: ${THANKS}` };
    } else if (to === 'wish' && wish) {
      // The wish closes with the change: its words read first.
      const given = wish;
      changeGarden(data.grade, 'basket-gift', { wish: given.id });
      message = { kind: 'right', text: `Darováno! ${given.joy} 💛 Nová nálepka mezi Kamarády 📒` };
    } else if (typeof to === 'object') {
      changeGarden(data.grade, 'basket-food', { produce, to: to.place });
      message = {
        kind: 'right',
        text: `Nasypáno! ${FEEDING_PLACES[to.place].name}: kdo přijde po další hře? 👀`,
      };
    }
  }
  function foodState(f: Food) {
    if (!canFill(animals, f.place)) return 'full';
    return inBasket(garden, f.produce) ? 'ok' : 'grow';
  }
  /** A thing of the world: built (the hive says what it does), locked (why), or to build. */
  function onthing(view: ThingView) {
    const { thing, offer } = view;
    if (offer.kind === 'open') {
      if (view.id === 'beehive') open({ kind: 'hive' });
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

  /** The hive's honey into the basket (a free change, no request). */
  function collectHoney() {
    const n = Math.min(built.honey, basketRoom(garden, HIVE_PRODUCE));
    close();
    if (n <= 0) {
      message = {
        kind: 'info',
        text: `V košíku je ${GARDEN.basketMax}× med, víc se nevejde.`,
      };
      return;
    }
    changeGarden(data.grade, 'collect-honey', {});
    message = { kind: 'right', text: `Do košíku: ${n}× med 🍯` };
  }

  function onanimal(id: AnimalId) {
    const a = ANIMALS[id];
    const n = visitsOf(animals, id);
    message = friends.includes(id)
      ? { kind: 'info', text: a.tamed }
      : { kind: 'info', text: `${a.name}: ${n} z ${TAME_VISITS} návštěv. Pak bude kamarád 💛` };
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
    honey={built.honey}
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
    onbasket={() => open({ kind: 'basket' })}
    {oncan}
    onfeeding={(place) => open({ kind: 'feeding', place })}
    {onanimal}
    onwish={() => open({ kind: 'wish' })}
    {onweed}
    {closed}
    {onarea}
    {things}
    {onthing}
  />

  {#snippet yesButton()}
    {#if sheet?.kind === 'confirm'}
      <button
        class="btn btn-primary"
        type="button"
        onclick={yes}
        disabled={busy}
        data-testid="garden-yes"
      >
        {VERBS[sheet.verb]}
      </button>
    {:else if sheet?.kind === 'weed'}
      <a class="btn btn-primary" href={weedHref(sheet.key)} data-testid="garden-yes">
        Jít na otázku
      </a>
    {:else if sheet?.kind === 'water'}
      <a class="btn btn-primary" href={routes.gardenWater(data.grade)} data-testid="garden-yes">
        💧 Jít plnit
      </a>
    {:else if sheet?.kind === 'hive'}
      <button class="btn btn-primary" type="button" onclick={collectHoney} data-testid="garden-yes">
        🍯 Sebrat med ({built.honey})
      </button>
    {:else}
      <button class="btn btn-primary" type="button" onclick={pullOut} data-testid="garden-yes">
        Vytrhnout
      </button>
    {/if}
  {/snippet}

  <Dialog
    bind:this={dialog}
    labelledby="garden-dialog-title"
    testid="garden-dialog"
    closeTestid="garden-close"
    onclose={() => (sheet = null)}
    actions={sheet?.kind === 'confirm' ||
    (sheet?.kind === 'plant' && sheet.remove) ||
    (sheet?.kind === 'hive' && built.honey > 0) ||
    (sheet?.kind === 'weed' && !!weedHref(sheet.key)) ||
    sheet?.kind === 'water'
      ? yesButton
      : undefined}
  >
    {#if sheet?.kind === 'sow'}
      {@const s = sheet}
      <h2 id="garden-dialog-title">Co zasadit?</h2>
      <p class="fits" data-testid="garden-fits">Sem se vejde: <b>{fitsHere(s)}</b></p>
      <ChoiceList>
        {#each areaSeeds(s.area as AreaId) as seed (seed.id)}
          {@const state = seedState(s, seed)}
          <ChoiceRow name={seed.name} testid="garden-seed-{seed.id}" data-state={state}>
            {#snippet picture()}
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
            {/snippet}
            {#snippet line()}
              <span class="shape" data-testid="garden-footprint-{seed.id}">
                <ShapePicture kind={seed.kind} columns={2} label={FIT_TEXT[seed.kind]} />
                {cellsText(seed.kind)}
              </span>
              <AcornText text={acornText`${acorns(SEED_PRICE[seed.kind])}`} />
            {/snippet}
            {#if state === 'ok'}
              <button
                class="btn btn-primary btn-sm"
                type="button"
                onclick={() => sow(s, seed)}
                data-testid="garden-pick-{seed.id}"
              >
                {VERBS.seed}
              </button>
            {:else if state === 'short'}
              <span>
                <AcornText
                  text={acornText`Ještě nasbírej ${acorns(SEED_PRICE[seed.kind] - balance)}`}
                />
              </span>
            {:else}
              <span>🚫 Sem se nevejde. {FIT_TEXT[seed.kind]}</span>
            {/if}
          </ChoiceRow>
        {/each}
      </ChoiceList>
    {:else if sheet?.kind === 'confirm'}
      <h2 id="garden-dialog-title"><AcornText text={sheet.ask} /></h2>
    {:else if sheet?.kind === 'locked'}
      <h2 id="garden-dialog-title">🔒 {sheet.text}</h2>
    {:else if sheet?.kind === 'plant' && sheetPlant && sheet.remove}
      <h2 id="garden-dialog-title">
        Vytrhnout {getSeed(sheetPlant.seed)!.accusative}? Semínko se nevrátí.
      </h2>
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
        {#if weeded(garden, s.area, sheetPlant)}
          <p class="note weeded" data-testid="garden-weeded">{WEEDED}</p>
        {:else if canPour(garden, s.area, sheetPlant.col, sheetPlant.row).ok}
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
            <button
              class="btn btn-primary btn-block"
              type="button"
              onclick={() => open({ kind: 'water' })}
              data-testid="garden-water"
            >
              💧 Naplnit konvičku
            </button>
          {:else}
            <p class="note">Až si zahraješ, bude čím zalévat 🌱</p>
          {/if}
        {/if}
        {#if weeded(garden, s.area, sheetPlant)}
          <!-- The weed first: no harvest line (said above). -->
        {:else if harvestYield(sheetPlant) > 0}
          {@const n = harvestYield(sheetPlant)}
          <button
            class="btn btn-primary btn-block"
            type="button"
            onclick={() => harvestFromMenu(s.area, sheetPlant!)}
            data-testid="garden-harvest"
          >
            🧺 Sklidit{n > 1 ? ` (${n})` : ''}
          </button>
        {:else}
          <p class="note" data-testid="garden-harvest-note">
            {harvestNote(s.area, sheetPlant)}
          </p>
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
      </div>
    {:else if sheet?.kind === 'basket'}
      <h2 id="garden-dialog-title">🧺 Košík</h2>
      {#if !basket.length}
        <p class="note">Košík je prázdný. Úrodu sklidíš ťuknutím na rostlinku.</p>
      {:else}
        <ChoiceList>
          {#each basket as [id, n] (id)}
            {@const uses = basketUses(id)}
            <ChoiceRow name={produceName(id)} testid="garden-produce-{id}" data-count={n}>
              {#snippet picture()}<ProducePicture {id} />{/snippet}
              {#snippet line()}V košíku: {n}{/snippet}
              {#if owlEats(id)}
                <button
                  class="btn btn-primary btn-sm"
                  type="button"
                  onclick={() => give(id, 'owl')}
                  data-testid="garden-give-owl"
                >
                  🦉 {BASKET_VERBS.owl}
                </button>
              {/if}
              {#if uses.wish}
                <button
                  class="btn btn-primary btn-sm"
                  type="button"
                  onclick={() => give(id, 'wish')}
                  data-testid="garden-give-wish"
                >
                  {BASKET_VERBS.wish}: {uses.wish.who}
                </button>
              {/if}
              {#each uses.foods as f (f.id)}
                <button
                  class="btn btn-primary btn-sm"
                  type="button"
                  onclick={() => give(id, f)}
                  data-testid="garden-give-{f.place}"
                >
                  {BASKET_VERBS.feeder}
                  {FEEDING_PLACES[f.place].into}
                </button>
              {/each}
            </ChoiceRow>
          {/each}
        </ChoiceList>
      {/if}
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
      <ChoiceList>
        {#each foodsAt(place) as f (f.id)}
          {@const state = foodState(f)}
          {@const n = visitsOf(animals, f.animal)}
          <ChoiceRow name={f.name} testid="garden-food-{f.id}" data-state={state}>
            {#snippet picture()}<AnimalPicture id={f.animal} still />{/snippet}
            {#snippet line()}
              {ANIMALS[f.animal].name}:
              {friends.includes(f.animal) ? 'kamarád 💛' : `${n} z ${TAME_VISITS}`}
            {/snippet}
            {#if state === 'ok'}
              {@const from = inBasket(garden, f.produce)!}
              <button
                class="btn btn-primary btn-sm"
                type="button"
                onclick={() => give(from, f)}
                data-testid="garden-pour-{f.id}"
              >
                {BASKET_VERBS.feeder} z košíku
              </button>
            {:else if state === 'grow'}
              <span class="grow" data-testid="garden-grow-{f.id}">{growText(f.produce)}</span>
            {/if}
          </ChoiceRow>
        {/each}
      </ChoiceList>
    {:else if sheet?.kind === 'wish' && wish}
      {@const fromBasket = inBasket(garden, wish.gift.produce)}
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
            {BASKET_VERBS.wish} z košíku
          </button>
        {:else}
          <p class="note" data-testid="garden-wish-grow">{growText(wish.gift.produce)}</p>
        {/if}
      </div>
    {:else if sheet?.kind === 'weed'}
      <svg class="big" viewBox="-30 -50 60 54" aria-hidden="true"><Weed still /></svg>
      <h2 id="garden-dialog-title">Plevel!</h2>
      <p class="stage" data-testid="garden-weed-text">Vytrhneš ho, když odpovíš správně.</p>
    {:else if sheet?.kind === 'water'}
      <svg class="big" viewBox="0 0 120 90" aria-hidden="true"><WateringCan level={0} /></svg>
      <h2 id="garden-dialog-title">Konvičku naplníš správnými odpověďmi.</h2>
    {:else if sheet?.kind === 'hive'}
      <svg class="big" viewBox="-34 -68 68 72" aria-hidden="true"><Beehive still /></svg>
      <h2 id="garden-dialog-title">Úl</h2>
      <p class="stage">Včelky opylují louku a nosí med 🍯</p>
      <p class="note" data-testid="garden-hive-honey">
        {#if built.honey > 0}
          V úlu je med: {built.honey} z {GARDEN.hiveHoney}
        {:else}
          Včelky zatím nosí med, přijď po další hře
        {/if}
      </p>
    {/if}
  </Dialog>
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
  .menu {
    display: grid;
    gap: 8px;
  }
  .grow {
    font-size: var(--fs-sm);
    font-weight: 700;
    color: var(--text-light);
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
</style>

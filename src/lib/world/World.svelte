<script lang="ts" module>
  import type { TrickName as ArrivalTrick } from '#lib/nest/catalogue.js';
  /**
   * The owl's last trick in the world and when (`Date.now()`), kept for the
   * app's life, so leaving the world and coming back within the gap shows none.
   */
  const arrival: { trick: ArrivalTrick | null; at: number | null } = { trick: null, at: null };
</script>

<script lang="ts">
  import { onDestroy, onMount, tick, untrack } from 'svelte';
  import type { ResolvedPathname } from '$app/types';
  import OwlGuide from '#lib/components/OwlGuide.svelte';
  import Basket from '#lib/garden/art/Basket.svelte';
  import ProducePicture from '#lib/garden/art/ProducePicture.svelte';
  import WateringCan from '#lib/garden/art/WateringCan.svelte';
  import type { GardenState, Plant, PlantMove } from '#lib/garden/garden.js';
  import { AREAS, CAN_SIZE, type AreaId } from '#lib/garden/seeds.js';
  import { acornPlain, acornText, acorns } from '#lib/acorns.js';
  import { ANIMAL_ART } from '#lib/nest/animal-art.js';
  import {
    ANIMALS,
    FEEDING_PLACE_IDS,
    FEEDING_PLACES,
    type AnimalId,
    type AnimalsState,
    type FeedingPlaceId,
  } from '#lib/nest/animals.js';
  import type { Wish } from '#lib/nest/wishes.js';
  import type { OwlProp } from '#lib/owl/owl.js';
  import type { AreaView, ThingView } from '#lib/state/garden.js';
  import Beehive from './art/Beehive.svelte';
  import Bowl from './art/Bowl.svelte';
  import FriendsBook from './art/FriendsBook.svelte';
  import HangingFeeder from './art/HangingFeeder.svelte';
  import Krmelec from './art/Krmelec.svelte';
  import Scenery from './art/Scenery.svelte';
  import Signpost from './art/Signpost.svelte';
  import WorldTree from './art/WorldTree.svelte';
  import { SCENE_ART, SCENE_OWL } from '#lib/nest/art.js';
  import HueFilters from '#lib/nest/art/HueFilters.svelte';
  import Spells from '#lib/nest/art/Spells.svelte';
  import TrickShow from '#lib/nest/art/TrickShow.svelte';
  import type { TrickName } from '#lib/nest/catalogue.js';
  import { arrivalTrick, TRICK_MS, TRICKS, trickDue } from '#lib/nest/tricks.js';
  import { destroySignal, sequence } from '#lib/lifecycle.js';
  import { after, delay } from '#lib/utils.js';
  import { hueFilter } from '#lib/nest/colors.js';
  import type { SpellId } from '#lib/nest/spells.js';
  import { FREE_FEEDING, type ThingId } from './things.js';
  import {
    animalSpot,
    BEEHIVE,
    THING_SPOTS,
    wishSpot as wishBubbleAt,
    bedBox,
    signBand,
    bedTools,
    CAN_BOX,
    FEEDING_SCALE,
    FEEDING_SPOTS,
    FRIENDS_BOOK,
    NEST_HIT,
    OWL,
    TREE,
    weedCells,
    CONIFER,
    CONIFERS,
    landPath,
    skyItemSkies,
    SKY_ARGS,
    SKY_FADE,
    spellSkies,
    WORLD,
  } from './layout.js';
  import {
    getPlace,
    placeAt,
    placeOfArea,
    PLACES,
    WORLD_COLS,
    WORLD_ROWS,
    type PlaceId,
  } from './places.js';
  import BedFence from './BedFence.svelte';
  import AreaGrounds from './art/AreaGrounds.svelte';
  import WorldBed from './WorldBed.svelte';

  /**
   * The owl's world (owner, "the owl's world"): one landscape of places on a
   * grid (`PLACES`, `WORLD`). A screen that holds it at a sensible size shows
   * it whole; a smaller one pans it natively in both axes, snapping to the
   * places, with signs at the edges naming the neighbours (a tap pans there,
   * smoothly, at once with reduced motion) and the place shown named at the
   * top. Each bed has a can and a basket (the water and the basket are the
   * account's, shared): a drag that starts on a can carries it and pours on
   * the plant under its spout (a drag to an edge pans); a tap on a plant
   * opens its menu, whose Zalít sends the can over to it (`visit`); after
   * pouring or letting go the can always flies back home. A plant pressed
   * and dragged (a mouse moved, a finger held still first) is carried to
   * another place in its bed (`onplantdrag`), panning at the edges too. Weeds, fruit, the
   * feeding places, the animals and their wishes are drawn where they are and
   * can be tapped. The book by the tree opens the friends' book ("Kamarádi").
   * The owl in her tree is the way into the nest, in the home
   * got there (`home`, its back part behind her, its front part over her
   * feet, as in the nest); the sky got in the nest and today's spell play
   * over the sky. When her tree comes into view (and the world has stopped
   * moving) she shows one of her active tricks once, as in the nest but
   * without its sound; the next arrival shows the next one. Everything acts
   * through callbacks; the page decides and keeps the requests (free changes
   * ride with a batch).
   */
  interface Props {
    garden: GardenState;
    animals: AnimalsState;
    /** Animals shown at their places: today's visitors and the friends. */
    shown: { id: AnimalId; place: PlaceId; friend: boolean }[];
    /** The open wish and who wishes it. */
    wish: Wish | null;
    views: AreaView[];
    balance: number;
    worn?: OwlProp[];
    weeds: { item: string; href: ResolvedPathname; area: string; index: number }[];
    start: PlaceId;
    /** A short line by the can at the start place (after a watering round). */
    callout?: string | null;
    /** Per area, the short reactions of its plants (`col:row` → `pour`). */
    fx: Record<string, Record<string, string>>;
    moving?: { area: string; plant: Plant } | null;
    /** The plant whose menu is open (framed in its bed). */
    selected?: { area: string; plant: Plant } | null;
    /** Where the moved plant would go and who makes room. */
    preview?: { col: number; row: number; moves: PlantMove[] } | null;
    target?: (
      area: string,
      col: number,
      row: number,
    ) => null | { ok: true } | { ok: false; text: string };
    nestHref: ResolvedPathname;
    /** The friends' book by the tree ("Kamarádi"). */
    friendsHref: ResolvedPathname;
    still?: boolean;
    /** The home got in the nest, drawn around the owl in the tree (none: the tree's plain nest). */
    home?: { id: string; hue: number } | null;
    /** Today's spell, over the sky. */
    spells?: readonly SpellId[];
    /** The sky got in the nest (a `sky` item id), over the world's sky. */
    sky?: string | null;
    /** The owl's active tricks, in order: one shows each time her tree comes into view (none: not known yet). */
    tricks?: readonly TrickName[];
    /** A tapped plant (its menu) or one the carried can is over: `poured` when the page poured on it. */
    onplant: (area: string, plant: Plant, how: 'tap' | 'drag') => 'poured' | 'other';
    oncell: (area: string, col: number, row: number) => void;
    /**
     * A plant pressed and dragged (a mouse moved 8px, a finger held still a
     * moment): it is lifted (`start`), the cell under the pointer reported
     * as it moves (`over`, null off the bed), and where it was let go
     * (`drop`, null: off the bed or cancelled).
     */
    onplantdrag?: (
      area: string,
      plant: Plant,
      step: 'start' | 'over' | 'drop',
      cell: { col: number; row: number } | null,
    ) => void;
    onfruit: (area: string, plant: Plant) => void;
    oncolumn: (view: AreaView) => void;
    onbasket: () => void;
    oncan: () => void;
    onfeeding: (id: FeedingPlaceId) => void;
    onanimal: (id: AnimalId) => void;
    onwish: () => void;
    /** The place shown changed (the page keeps it in the URL). */
    onplace?: (place: PlaceId) => void;
    /** Areas with a place that are not open yet: a fence with a lock stands where the bed will be. */
    closed?: AreaView[];
    onarea?: (view: AreaView) => void;
    /**
     * The things of the world (feeding places but the bird feeder, the
     * beehive): built ones drawn, the others the shared fence with a sign
     * where they will stand (none given: all built).
     */
    things?: ThingView[];
    onthing?: (view: ThingView) => void;
  }

  let {
    garden,
    animals,
    shown,
    wish,
    views,
    balance,
    worn,
    weeds,
    start,
    callout = null,
    fx,
    moving = null,
    selected = null,
    preview = null,
    target = () => null,
    nestHref,
    friendsHref,
    still = false,
    onplant,
    oncell,
    onplantdrag = () => {},
    onfruit,
    oncolumn,
    onbasket,
    oncan,
    onfeeding,
    onanimal,
    onwish,
    onplace,
    closed = [],
    onarea = () => {},
    things = [],
    onthing = () => {},
    home = null,
    spells = [],
    sky = null,
    tricks = [],
  }: Props = $props();

  const { width: W, height: H, col: COL, row: ROW, bleed: BLEED } = WORLD;
  const uid = $props.id();

  /** The home's drawing, and the nest scene put on the world so the owl stands in it as there. */
  const Home = $derived(home ? SCENE_ART[home.id] : null);
  const HOME_K = OWL.width / SCENE_OWL.width;
  const HOME_AT = `translate(${OWL.x - SCENE_OWL.x * HOME_K} ${OWL.y - SCENE_OWL.y * HOME_K}) scale(${HOME_K})`;
  /** The sky got in the nest: its drawing (not recolourable, so in its own colours). */
  const SkyArt = $derived(sky ? SCENE_ART[sky] : null);

  // ---- the window and the scale ----
  let frameW = $state(360);
  let frameH = $state(684);
  let innerH = $state(740);
  const availH = $derived(Math.max(300, innerH - 56));
  const fitScale = $derived(Math.min(frameW / W, availH / H));
  /** The whole world when it fits at a sensible size (a cell stays a finger wide). */
  const fits = $derived(fitScale >= 0.7);
  /**
   * Else, when the world's width fits at the smallest scale (a wide, short
   * window), that scale, panning up and down only; else about a place per
   * screen: a place's width, never smaller than three quarters.
   */
  const MIN_SCALE = 0.75;
  const s = $derived(
    fits
      ? fitScale
      : frameW >= W * MIN_SCALE
        ? MIN_SCALE
        : Math.max(MIN_SCALE, Math.min(1.3, frameW / COL, availH / ROW + 0.1)),
  );
  /** Panning in each direction: only where the world is bigger than the window. */
  const panX = $derived(!fits && W * s > frameW + 1);
  const panY = $derived(!fits && H * s > frameH + 1);

  let vp: HTMLDivElement | undefined = $state();
  let sizer: HTMLDivElement | undefined = $state();
  // svelte-ignore state_referenced_locally
  let at = $state<{ col: number; row: number }>({
    col: getPlace(start).col,
    row: getPlace(start).row,
  });
  const here = $derived(placeAt(at.col, at.row)?.id ?? start);

  /**
   * A pan started by a tap: where it ends and when it gives up. Until it lands
   * the place stays the target's and the signs step away (owner: they blinked,
   * new names jumping in while the world was still on its way).
   */
  let travel: { left: number; top: number; until: number } | null = null;
  let panning = $state(false);
  function landed() {
    travel = null;
    panning = false;
  }

  function measure() {
    if (!vp || !sizer) return;
    if (travel) {
      const there =
        Math.abs(vp.scrollLeft - travel.left) < 2 && Math.abs(vp.scrollTop - travel.top) < 2;
      if (!there && performance.now() < travel.until) return;
      landed();
    }
    const r = sizer.getBoundingClientRect();
    const v = vp.getBoundingClientRect();
    const cx = v.left + v.width / 2 - r.left;
    const cy = v.top + v.height / 2 - r.top;
    // A window wider or taller than a place: the place whose snap the scroll
    // sits at stays (several places share the scroll's end), else the centre's.
    const { scrollWidth, scrollHeight, clientWidth, clientHeight, scrollLeft, scrollTop } = vp;
    const snapX = (c: number) => Math.min(c * COL * s, scrollWidth - clientWidth);
    const snapY = (r: number) => (r === 0 ? 0 : scrollHeight - clientHeight);
    const keepCol = Math.abs(snapX(at.col) - scrollLeft) < 2;
    const keepRow = Math.abs(snapY(at.row) - scrollTop) < 2;
    const col = keepCol
      ? at.col
      : Math.max(0, Math.min(WORLD_COLS - 1, Math.floor(cx / (COL * s))));
    const row = keepRow
      ? at.row
      : Math.max(0, Math.min(WORLD_ROWS - 1, Math.floor(cy / (ROW * s))));
    if (col !== at.col || row !== at.row) {
      at = { col, row };
      onplace?.(placeAt(col, row)!.id);
    }
  }
  const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  /** Pans so the place is in view (smoothly, at once with reduced motion). */
  function go(id: PlaceId, smooth = true) {
    if (!vp) return;
    const p = getPlace(id);
    at = { col: p.col, row: p.row };
    const left = Math.min(panX ? p.col * COL * s : 0, vp.scrollWidth - vp.clientWidth);
    const top = panY && p.row !== 0 ? vp.scrollHeight - vp.clientHeight : 0;
    const animate = smooth && !reduced();
    travel = animate ? { left, top, until: performance.now() + 1500 } : null;
    panning = animate && (Math.abs(vp.scrollLeft - left) >= 2 || Math.abs(vp.scrollTop - top) >= 2);
    if (!panning) travel = null;
    vp.scrollTo({ left, top, behavior: animate ? 'smooth' : 'instant' });
  }
  const neighbour = (dc: number, dr: number) => placeAt(at.col + dc, at.row + dr);

  /**
   * Where the signs stand on the screen: in the path between the two rows
   * (`SIGN_BAND`, world units), where no bed is, clamped into the window. The
   * place's own name is no sign: a label at the window's top (owner: glued
   * over the up sign it read as one more way to go).
   */
  const SIGN_H = 44;
  const signs = $derived.by(() => {
    const off = panY && at.row === 1 ? H * s - frameH : 0;
    const clamp = (y: number) => Math.max(8, Math.min(frameH - SIGN_H - 8, y));
    return { band: clamp(signBand(here) * s - off) };
  });

  onMount(() => {
    void tick().then(() => go(start, false));
  });
  /** The window's size decides whole or panned: a change re-aims at the place. */
  $effect(() => {
    void fits;
    void s;
    void tick().then(() => go(fits ? start : here, false));
  });

  // ---- the owl's trick when her tree comes into view ----
  const destroyed = destroySignal();
  const settle = sequence(destroyed);
  const act = sequence(destroyed);
  /** The world is moving (a scroll, a drag), until a quarter second after its last scroll. */
  let scrolling = $state(false);
  $effect(() => {
    const el = vp;
    if (!el) return;
    const onScroll = () => {
      scrolling = true;
      after(250, () => (scrolling = false), settle.start());
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  });
  const nestPlace = getPlace('nest');
  /** The tree is on the screen: the whole world, or its place's column and row. */
  const treeInView = $derived(
    (!panX || at.col === nestPlace.col) && (!panY || at.row === nestPlace.row),
  );
  /** The trick being shown; a new `trickRun` draws the owl anew to play it. */
  let showing = $state<TrickName | null>(null);
  let trickRun = $state(0);
  let atTree = false;
  $effect(() => {
    if (!treeInView) {
      atTree = false;
      untrack(() => {
        act.stop();
        showing = null;
      });
      return;
    }
    // No tricks yet (the wallet not known yet): the arrival waits for them.
    if (scrolling || panning || atTree || !tricks.length) return;
    atTree = true;
    // At most one trick a minute, however often the child passes by.
    const now = Date.now();
    if (!trickDue(arrival.at, now)) return;
    const trick = arrivalTrick(tricks, arrival.trick, Math.random);
    if (!trick) return;
    arrival.trick = trick;
    arrival.at = now;
    untrack(() => void showTrick(trick));
  });
  async function showTrick(trick: TrickName) {
    const signal = act.start();
    showing = trick;
    trickRun++;
    if ((await delay(TRICK_MS, signal)) === 'done') showing = null;
  }
  /** What the owl wears; during a show its shout takes the speech bubble's place. */
  const owlWorn = $derived(showing ? worn?.filter((w) => w.slot !== 'bubble') : worn);

  // ---- the cans: one by each bed; a drag that starts on one carries it ----
  const empty = $derived(garden.water <= 0);
  /** The can being carried (its bed's area) and where, in world units. */
  let carried = $state<{ area: string; x: number; y: number } | null>(null);
  /** A can flying over to a tapped plant, before it flies home. */
  let visiting = $state<{ area: string; x: number; y: number } | null>(null);
  let pouring = $state(false);
  let canEl: HTMLButtonElement | undefined;
  let grab = { x: 0, y: 0 };
  let downAt: { x: number; y: number } | null = null;
  let pointer = { x: 0, y: 0 };
  let moved = false;
  let lastPour = -Infinity;
  let over: Element | null = null;
  let raf = 0;
  let armed = { left: false, right: false, top: false, bottom: false };
  /** The line by the can (after a watering round), until the can is used. */
  let used = $state(false);
  const hint = $derived(used ? null : callout);

  function toWorld(cx: number, cy: number) {
    const r = sizer!.getBoundingClientRect();
    return { x: (cx - r.left) / s, y: (cy - r.top) / s };
  }
  function canAt(area: string, home: { x: number; y: number }) {
    if (carried?.area === area) return carried;
    if (visiting?.area === area) return visiting;
    return home;
  }
  /** The plant under the carried can's spout, poured on (at most every 450 ms). */
  function place() {
    if (!carried || !canEl) return;
    const w = toWorld(pointer.x, pointer.y);
    carried = {
      ...carried,
      x: Math.max(0, Math.min(W - CAN_BOX.width, w.x - grab.x)),
      y: Math.max(0, Math.min(H - CAN_BOX.height, w.y - grab.y)),
    };
    const r = canEl.getBoundingClientRect();
    // The spout's mouth itself (owner: the can held over the bed waters the
    // plant whose box its spout is in, not a spot under it).
    const sx = r.left + r.width * 0.98;
    const sy = r.top + r.height * 0.36;
    let next: Element | null = null;
    for (const el of document.elementsFromPoint(sx, sy)) {
      next = el.closest('[data-plant]');
      if (next) break;
    }
    if (next !== over) {
      over?.classList.remove('drag-over');
      next?.classList.add('drag-over');
      over = next;
    }
    pouring = !!next && !empty;
    const key = next?.getAttribute('data-plant');
    const now = performance.now();
    if (key && !empty && now - lastPour > 450) {
      const [area, col, row] = key.split(':');
      const plant = garden.areas[area!]?.plants.find(
        (p) => p.col === Number(col) && p.row === Number(row),
      );
      if (plant && onplant(area!, plant, 'drag') === 'poured') lastPour = now;
    }
  }
  /** While the can or a plant is held near an edge of the window, the world pans under it. */
  function edgePan() {
    if ((!carried && !plantDrag) || !vp) return;
    const r = vp.getBoundingClientRect();
    const EDGE = 48;
    const into = {
      left: r.left + EDGE - pointer.x,
      right: pointer.x - (r.right - EDGE),
      top: r.top + EDGE - pointer.y,
      bottom: pointer.y - (r.bottom - EDGE),
    };
    // An edge pans only once the can has been out of its zone: a can picked up
    // near an edge does not run off at once.
    for (const k of ['left', 'right', 'top', 'bottom'] as const) if (into[k] <= 0) armed[k] = true;
    const step = (k: keyof typeof into) =>
      armed[k] ? Math.round(Math.max(0, Math.min(1, into[k] / EDGE)) * 12) : 0;
    const dx = step('right') - step('left');
    const dy = step('bottom') - step('top');
    if (dx || dy) {
      vp.scrollBy(dx, dy);
      if (carried) place();
      else plantOver();
    }
    raf = requestAnimationFrame(edgePan);
  }
  function down(e: PointerEvent, area: string, home: { x: number; y: number }) {
    canEl = e.currentTarget as HTMLButtonElement;
    canEl.setPointerCapture?.(e.pointerId);
    downAt = { x: e.clientX, y: e.clientY };
    pointer = { ...downAt };
    const w = toWorld(e.clientX, e.clientY);
    grab = { x: w.x - home.x, y: w.y - home.y };
    moved = false;
    pendingArea = area;
    pendingHome = home;
  }
  let pendingArea = '';
  let pendingHome = { x: 0, y: 0 };
  function move(e: PointerEvent) {
    if (!downAt) return;
    pointer = { x: e.clientX, y: e.clientY };
    if (!moved && Math.hypot(pointer.x - downAt.x, pointer.y - downAt.y) < 8) return;
    if (!moved) {
      moved = true;
      used = true;
      carried = { area: pendingArea, ...pendingHome };
      armed = { left: false, right: false, top: false, bottom: false };
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(edgePan);
    }
    place();
  }
  /** Let go: the can flies back to its spot by its bed; the world settles on a place. */
  function up() {
    over?.classList.remove('drag-over');
    over = null;
    downAt = null;
    const wasCarried = !!carried;
    carried = null;
    pouring = false;
    cancelAnimationFrame(raf);
    if (wasCarried && !fits) {
      measure();
      go(here);
    }
  }
  function click() {
    if (moved) {
      moved = false;
      return;
    }
    oncan();
  }
  // ---- a plant pressed and dragged to another place in its bed ----
  /**
   * How a press on a plant becomes a drag. The world pans natively by touch,
   * so a finger must hold still this long first (a quicker move pans, a
   * quick tap opens the menu); then the plant is lifted and the page stops
   * panning (`holdTouch`). A mouse does not pan the world: a drag starts
   * after it moves 8px.
   */
  const HOLD_MS = 350;
  let press: {
    area: string;
    plant: Plant;
    id: number;
    x: number;
    y: number;
    touch: boolean;
    timer: number;
  } | null = null;
  let plantDrag = $state<{ area: string; plant: Plant } | null>(null);
  let overCell: string | null = null;
  /** A drag ends with the button's click: it opens no menu. */
  let swallow = false;

  function plantDown(e: PointerEvent, area: string, plant: Plant) {
    if (moving || press || carried || e.button !== 0) return;
    const touch = e.pointerType !== 'mouse';
    press = { area, plant, id: e.pointerId, x: e.clientX, y: e.clientY, touch, timer: 0 };
    pointer = { x: e.clientX, y: e.clientY };
    if (touch) press.timer = window.setTimeout(lift, HOLD_MS);
    window.addEventListener('pointermove', plantMove);
    window.addEventListener('pointerup', plantUp);
    window.addEventListener('pointercancel', plantCancel);
    window.addEventListener('touchmove', holdTouch, { passive: false });
  }
  /** Once a plant is lifted, a finger's moves drag it instead of panning the world. */
  function holdTouch(e: TouchEvent) {
    if (plantDrag && e.cancelable) e.preventDefault();
  }
  function lift() {
    if (!press || plantDrag) return;
    plantDrag = { area: press.area, plant: press.plant };
    overCell = null;
    armed = { left: false, right: false, top: false, bottom: false };
    onplantdrag(press.area, press.plant, 'start', null);
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(edgePan);
    plantOver();
  }
  /** The bed's cell under the pointer, or null. */
  function cellUnder(area: string): { col: number; row: number } | null {
    const at = placed.find((p) => p.view.id === area);
    if (!at || !sizer) return null;
    const w = toWorld(pointer.x, pointer.y);
    const col = Math.floor((w.x - at.box.x) / at.box.cell);
    const row = Math.floor((w.y - at.box.y) / at.box.row);
    return col >= 0 && col < at.view.open.columns && row >= 0 && row < 2 ? { col, row } : null;
  }
  function plantOver() {
    if (!plantDrag) return;
    const cell = cellUnder(plantDrag.area);
    const key = cell ? `${cell.col}:${cell.row}` : null;
    if (key === overCell) return;
    overCell = key;
    onplantdrag(plantDrag.area, plantDrag.plant, 'over', cell);
  }
  function plantMove(e: PointerEvent) {
    if (!press || e.pointerId !== press.id) return;
    pointer = { x: e.clientX, y: e.clientY };
    if (plantDrag) return plantOver();
    if (Math.hypot(pointer.x - press.x, pointer.y - press.y) < 8) return;
    // A finger that moves before the hold pans the world; a mouse lifts the plant.
    if (press.touch) endPress();
    else lift();
  }
  function plantUp(e: PointerEvent) {
    if (!press || e.pointerId !== press.id) return;
    pointer = { x: e.clientX, y: e.clientY };
    if (plantDrag) {
      const { area, plant } = plantDrag;
      onplantdrag(area, plant, 'drop', cellUnder(area));
      swallow = true;
      setTimeout(() => (swallow = false), 0);
    }
    endPress();
  }
  function plantCancel(e: PointerEvent) {
    if (!press || e.pointerId !== press.id) return;
    if (plantDrag) onplantdrag(plantDrag.area, plantDrag.plant, 'drop', null);
    endPress();
  }
  function endPress() {
    if (press) clearTimeout(press.timer);
    press = null;
    window.removeEventListener('pointermove', plantMove);
    window.removeEventListener('pointerup', plantUp);
    window.removeEventListener('pointercancel', plantCancel);
    window.removeEventListener('touchmove', holdTouch);
    if (!plantDrag) return;
    plantDrag = null;
    overCell = null;
    cancelAnimationFrame(raf);
    if (!fits) {
      measure();
      go(here);
    }
  }
  onDestroy(endPress);
  function tapPlant(area: string, plant: Plant) {
    if (swallow) return;
    onplant(area, plant, 'tap');
  }

  /** The can flies over to a plant the page poured on (its menu's Zalít), then home. */
  let visitTimer = 0;
  export function visit(area: string, plant: Plant) {
    const box = placed.find((p) => p.view.id === area)?.box;
    if (!box) return;
    used = true;
    clearTimeout(visitTimer);
    visiting = {
      area,
      x: box.x + plant.col * box.cell - CAN_BOX.width * 0.7,
      y: box.y + plant.row * box.row - CAN_BOX.height * 0.8,
    };
    visitTimer = window.setTimeout(() => (visiting = null), reduced() ? 300 : 700);
  }

  // ---- what stands where ----
  const openViews = $derived(
    views.filter((v): v is AreaView & { open: NonNullable<AreaView['open']> } => !!v.open),
  );
  const placed = $derived(
    openViews.flatMap((v) => {
      const place = placeOfArea(v.id);
      return place
        ? [{ view: v, place, box: bedBox(place, v.open.columns, v.column.kind !== 'max') }]
        : [];
    }),
  );
  const basket = $derived(
    Object.entries(garden.basket).flatMap(([id, n]) =>
      Array.from({ length: Math.min(2, n ?? 0) }, () => id),
    ),
  );
  const basketCount = $derived(Object.values(garden.basket).reduce((a, n) => a + (n ?? 0), 0));
  const weedsOf = (area: string, bed: NonNullable<AreaView['open']>) => {
    const mine = weeds.filter((w) => w.area === area);
    const cells = weedCells(bed, mine.length);
    return mine.map((w, i) => ({ ...w, ...cells[i]! }));
  };
  const foodAt = (id: FeedingPlaceId) => animals.food[id] ?? null;
  const thingView = (id: ThingId) => things.find((t) => t.id === id);
  /** A thing stands: built, or not listed (nothing given: everything stands). */
  const stands = (id: ThingId) => (thingView(id)?.offer.kind ?? 'open') === 'open';
  /** A feeding place stands: the bird feeder from the start, the others once built. */
  const feedingStands = (id: FeedingPlaceId) => FREE_FEEDING.includes(id) || stands(id as ThingId);
  /** The things not built yet, each a fence with a sign at its spot. */
  const unbuilt = $derived(things.filter((t) => t.offer.kind !== 'open'));
  const thingState = (t: ThingView) =>
    t.offer.kind === 'locked'
      ? 'locked'
      : t.offer.kind === 'buy' && balance < t.offer.price
        ? 'short'
        : 'buy';
  const thingLabel = (t: ThingView) =>
    t.offer.kind === 'buy'
      ? acornPlain(acornText`${t.thing.name}: postavit za ${acorns(t.offer.price)}`)
      : t.offer.kind === 'locked'
        ? t.offer.text
        : t.thing.name;
  const birdHere = $derived(shown.filter((a) => a.id !== 'owlet'));
  const wishSpot = $derived.by(() => {
    if (!wish) return null;
    const a = shown.find((x) => x.id === wish.friend);
    return a ? wishBubbleAt(animalSpot(a.id, a.place)) : null;
  });
  const animalLabel = (a: { id: AnimalId; friend: boolean }) =>
    a.friend ? `${ANIMALS[a.id].name}: kamarád` : `${ANIMALS[a.id].name}: na návštěvě`;
</script>

<svelte:window bind:innerHeight={innerH} />

<div
  class="frame"
  class:fits
  class:dragging={!!carried || !!plantDrag}
  bind:clientWidth={frameW}
  bind:clientHeight={frameH}
  style="--s: {s}; --horizon: {WORLD.horizon * s}px; height: {fits
    ? `${H * s}px`
    : 'calc(100svh - 56px)'}"
  data-testid="world"
  data-place={here}
  data-fits={fits}
>
  <div
    class="viewport"
    bind:this={vp}
    onscroll={measure}
    onscrollend={() => {
      landed();
      measure();
    }}
    data-testid="world-viewport"
  >
    <div class="sizer" bind:this={sizer} style="width: {W * s}px; height: {H * s}px">
      {#each PLACES as p (p.id)}
        <div
          class="snap"
          class:far={p.row === 0}
          style="left: {p.col * COL * s}px; top: {p.row * ROW * s}px; width: {COL *
            s}px; height: {ROW * s}px"
          data-snap={p.id}
        ></div>
      {/each}
      <div class="world" style="transform: scale({s})">
        <svg class="art" viewBox="{-BLEED} 0 {W + 2 * BLEED} {H}" aria-hidden="true">
          <Scenery bleed={BLEED} {still} />
          <AreaGrounds open={Object.keys(garden.areas)} />
          {#if stands('beehive')}
            <g transform="translate({BEEHIVE.x} {BEEHIVE.y})" data-testid="world-beehive">
              <Beehive {still} />
            </g>
          {/if}
          {#if feedingStands('krmelec')}
            <g
              transform="translate({FEEDING_SPOTS.krmelec.x} {FEEDING_SPOTS.krmelec
                .y}) scale({FEEDING_SCALE.krmelec})"
            >
              <Krmelec food={foodAt('krmelec')} {still} />
            </g>
          {/if}
          {#if feedingStands('bowl')}
            <g transform="translate({FEEDING_SPOTS.bowl.x} {FEEDING_SPOTS.bowl.y})">
              <Bowl food={foodAt('bowl')} />
            </g>
          {/if}
          <g transform="translate({TREE.x} {TREE.y}) scale({TREE.k})">
            <WorldTree {still} nest={!Home} />
          </g>
          {#if Home && home}
            <HueFilters uid="{uid}-home-back" />
            <g
              transform={HOME_AT}
              filter={hueFilter(`${uid}-home-back`, home.hue)}
              data-testid="world-home"
              data-item={home.id}
              data-hue={home.hue || undefined}
            >
              <Home part="back" outside />
            </g>
          {/if}
          {#if feedingStands('nut-bowl')}
            <g
              transform="translate({FEEDING_SPOTS['nut-bowl'].x} {FEEDING_SPOTS['nut-bowl']
                .y}) scale({FEEDING_SCALE['nut-bowl']})"
            >
              <Bowl food={foodAt('nut-bowl')} wood />
            </g>
          {/if}
          <g transform="translate({FRIENDS_BOOK.x} {FRIENDS_BOOK.y}) scale({FRIENDS_BOOK.k})">
            <FriendsBook />
          </g>
          <g
            transform="translate({FEEDING_SPOTS['bird-feeder'].x} {FEEDING_SPOTS['bird-feeder']
              .y}) scale({FEEDING_SCALE['bird-feeder']})"
          >
            <HangingFeeder food={foodAt('bird-feeder')} {still} />
          </g>
          {#each shown as a (a.id)}
            {@const spot = animalSpot(a.id, a.place)}
            {@const Art = ANIMAL_ART[a.id]}
            <g
              transform="translate({spot.x} {spot.y}) scale({spot.flip
                ? -spot.k
                : spot.k} {spot.k})"
              data-animal={a.id}
              data-friend={a.friend}
            >
              <Art {still} />
            </g>
          {/each}
        </svg>

        <div
          class="owl"
          style="left: {OWL.x}px; top: {OWL.y}px; width: {OWL.width}px"
          data-testid="world-owl"
          data-trick={showing}
          data-shows={trickRun}
        >
          {#key trickRun}
            <OwlGuide
              worn={owlWorn}
              mood={showing ? TRICKS[showing].pose : undefined}
              play={showing}
            />
          {/key}
        </div>
        {#if Home && home}
          <svg class="layer" viewBox="0 0 {W} {H}" aria-hidden="true">
            <HueFilters uid="{uid}-home-front" />
            <g
              transform={HOME_AT}
              filter={hueFilter(`${uid}-home-front`, home.hue)}
              data-testid="world-home-front"
            >
              <Home part="front" outside />
            </g>
          </svg>
        {/if}
        {#if showing}
          <!-- The trick's particles and shout around the owl, in the nest scene's units put on the world. -->
          <svg class="layer" viewBox="0 0 {W} {H}" aria-hidden="true">
            <g transform={HOME_AT}>
              {#key trickRun}<TrickShow trick={showing} />{/key}
            </g>
          </svg>
        {/if}
        <a
          class="hit"
          href={nestHref}
          style="left: {NEST_HIT.x}px; top: {NEST_HIT.y}px; width: {NEST_HIT.width}px; height: {NEST_HIT.height}px"
          aria-label="Hnízdo se sovou"
          data-testid="world-nest"
        ></a>
        <a
          class="hit"
          href={friendsHref}
          style="left: {FRIENDS_BOOK.hit.x}px; top: {FRIENDS_BOOK.hit.y}px; width: {FRIENDS_BOOK.hit
            .width}px; height: {FRIENDS_BOOK.hit.height}px"
          aria-label="Kamarádi"
          data-testid="world-friends"
        ></a>

        {#each FEEDING_PLACE_IDS.filter(feedingStands) as id (id)}
          {@const hit = FEEDING_SPOTS[id].hit}
          <button
            type="button"
            class="hit"
            style="left: {hit.x}px; top: {hit.y}px; width: {hit.width}px; height: {hit.height}px"
            aria-label="{FEEDING_PLACES[id].name}{foodAt(id) ? ': plné' : ''}"
            data-testid="world-feeding-{id}"
            data-food={foodAt(id) ?? ''}
            onclick={() => onfeeding(id)}
          ></button>
        {/each}

        {#each birdHere as a (a.id)}
          {@const spot = animalSpot(a.id, a.place)}
          <button
            type="button"
            class="hit animal"
            style="left: {spot.x - 34 * spot.k}px; top: {spot.y - 56 * spot.k}px; width: {68 *
              spot.k}px; height: {56 * spot.k}px"
            aria-label={animalLabel(a)}
            data-testid="world-animal-{a.id}"
            onclick={() => onanimal(a.id)}
          ></button>
        {/each}

        {#if wish && wishSpot}
          <button
            type="button"
            class="wish"
            style="left: {wishSpot.x}px; top: {wishSpot.y}px"
            aria-label="{wish.who} by si přál: {wish.gift.name}"
            data-testid="world-wish"
            data-wish={wish.id}
            onclick={onwish}
          >
            <svg viewBox="-30 -26 60 50" aria-hidden="true">
              <path
                d="M-26 -4Q-28 -22 -8 -22Q0 -30 12 -22Q28 -22 26 -4Q28 12 10 12L-2 22L0 12Q-26 14 -26 -4Z"
                fill="#fff"
                stroke="#94a3b8"
                stroke-width="2"
              />
            </svg>
            <span class="gift" aria-hidden="true">
              {#if wish.gift.produce}
                <ProducePicture id={wish.gift.produce[0]!} />
              {:else}
                {wish.gift.emoji}
              {/if}
            </span>
          </button>
        {/if}

        <!-- The places' names on the ground when the whole width shows (no here sign then). -->
        {#if !panX}
          {#each PLACES as p (p.id)}
            <span
              class="plate"
              style="left: {p.col * COL + COL / 2}px; top: {p.row === 0
                ? 150
                : signBand(p.id) + 8}px"
              aria-hidden="true"
            >
              {p.name}
            </span>
          {/each}
        {/if}

        {#each placed as { view, place, box } (view.id)}
          {@const tools = bedTools(place)}
          {@const home = tools.can}
          {@const pos = canAt(view.id, home)}
          <div class="bed" style="left: {box.x}px; top: {box.y}px">
            <WorldBed
              area={view.id}
              bed={view.open}
              column={view.column}
              cell={box.cell}
              row={box.row}
              {balance}
              fx={fx[view.id] ?? {}}
              weeds={weedsOf(view.id, view.open)}
              target={(c, r) => (moving?.area === view.id ? target(view.id, c, r) : null)}
              chosen={moving?.area === view.id ? moving.plant : null}
              selected={selected?.area === view.id ? selected.plant : null}
              preview={moving?.area === view.id ? preview : null}
              dragging={plantDrag?.area === view.id}
              {still}
              onplant={(p) => tapPlant(view.id, p)}
              onplantdown={(e, p) => plantDown(e, view.id, p)}
              oncell={(c, r) => oncell(view.id, c, r)}
              onfruit={(p) => onfruit(view.id, p)}
              oncolumn={() => oncolumn(view)}
            />
          </div>

          <button
            type="button"
            class="basket"
            style="left: {tools.basket.x}px; top: {tools.basket.y}px"
            aria-label="Košík: {basketCount}"
            data-testid="garden-basket-{view.id}"
            data-count={basketCount}
            onclick={onbasket}
          >
            <svg viewBox="-50 -80 100 84" aria-hidden="true"><Basket produce={basket} /></svg>
            <span class="count" aria-hidden="true">{basketCount}</span>
          </button>

          <button
            type="button"
            class="can"
            class:lifted={carried?.area === view.id}
            class:visiting={visiting?.area === view.id}
            class:pouring={carried?.area === view.id && pouring}
            class:empty
            style="left: {pos.x}px; top: {pos.y}px; width: {CAN_BOX.width}px; height: {CAN_BOX.height}px"
            aria-label={empty
              ? 'Konvička je prázdná: naplň ji správnými odpověďmi'
              : `Konvička: ${garden.water} z ${CAN_SIZE} kapek. Přetáhni ji na kytičku, nebo ťukni na kytičku a vyber Zalít.`}
            data-testid="garden-can-{view.id}"
            data-water={garden.water}
            data-home={carried?.area === view.id || visiting?.area === view.id ? 'away' : 'home'}
            onpointerdown={(e) => down(e, view.id, home)}
            onpointermove={move}
            onpointerup={up}
            onpointercancel={up}
            onclick={click}
          >
            <svg class="body" viewBox="0 0 120 90" aria-hidden="true">
              <WateringCan level={garden.water} />
            </svg>
            {#if carried?.area === view.id && pouring}
              <span class="stream" aria-hidden="true">
                {#each [0, 1, 2, 3] as i (i)}<i style="--i: {i}"></i>{/each}
              </span>
            {/if}
            {#if empty}
              <span class="fill">💧 Naplnit</span>
            {:else if carried?.area !== view.id}
              <span class="drops" aria-hidden="true">
                {#each Array.from({ length: CAN_SIZE }, (_, i) => i) as i (i)}
                  <svg viewBox="-6 -9 12 16" class:full={i < garden.water}>
                    <path d="M0 -8Q6 0 5 3A5 5 0 0 1 -5 3Q-6 0 0 -8Z" />
                  </svg>
                {/each}
              </span>
            {/if}
          </button>
          {#if hint && place === start && !carried}
            <div
              class="callout"
              style="left: {home.x + CAN_BOX.width / 2}px; top: {home.y - 12}px"
              data-testid="world-callout"
            >
              {hint}
            </div>
          {/if}
        {/each}

        {#each closed as view (view.id)}
          {@const place = placeOfArea(view.id)}
          {#if place && view.offer}
            {@const box = bedBox(place, 1, false)}
            {@const area = AREAS[view.id as AreaId]}
            <BedFence
              sign={view.offer.kind === 'buy' ? '➕' : '🔒'}
              label={view.offer.kind === 'buy'
                ? acornPlain(acornText`${area.name}: otevřít za ${acorns(view.offer.price)}`)
                : `${area.name}: ${view.offer.text}`}
              testid={view.offer.kind === 'buy'
                ? `garden-area-buy-${view.id}`
                : `garden-area-lock-${view.id}`}
              state={view.offer.kind === 'buy' ? 'buy' : 'locked'}
              pieces={3}
              style="left: {box.x + (box.width - 144) / 2}px; top: {box.y +
                box.row * 0.35}px; width: 144px; height: {box.height - box.row * 0.35}px"
              onclick={() => onarea(view)}
            />
          {/if}
        {/each}

        {#each unbuilt as t (t.id)}
          {@const box = THING_SPOTS[t.id]}
          <BedFence
            sign={t.offer.kind === 'locked' ? '🔒' : '➕'}
            label={thingLabel(t)}
            testid="world-thing-{t.id}"
            state={thingState(t)}
            pieces={box.width >= 100 ? 2 : 1}
            style="left: {box.x}px; top: {box.y}px; width: {box.width}px; height: {box.height}px"
            onclick={() => onthing(t)}
          />
        {/each}
        {#if thingView('beehive')?.offer.kind === 'open'}
          {@const box = THING_SPOTS.beehive}
          <button
            type="button"
            class="hit"
            style="left: {box.x}px; top: {box.y}px; width: {box.width}px; height: {box.height}px"
            aria-label="Úl"
            data-testid="world-thing-beehive"
            data-state="open"
            onclick={() => onthing(thingView('beehive')!)}
          ></button>
        {/if}

        <svg class="night-tint" viewBox="{-BLEED} 0 {W + 2 * BLEED} {H}" aria-hidden="true">
          <defs>
            <linearGradient
              id="{uid}-night"
              gradientUnits="userSpaceOnUse"
              x1="0"
              y1="100"
              x2="0"
              y2={H}
            >
              <stop offset="0" stop-color="#5b63a6" />
              <stop offset="0.4" stop-color="#6c74b4" />
              <stop offset="1" stop-color="#7880bc" />
            </linearGradient>
          </defs>
          <g fill="url(#{uid}-night)">
            <path d={landPath(BLEED)} />
            {#each CONIFERS as [x, y, k] (x)}
              <g transform="translate({x} {y}) scale({k})">
                <path d={CONIFER.trunk} />
                <path d={CONIFER.crown} />
              </g>
            {/each}
          </g>
        </svg>
        <svg class="night-sky" viewBox="0 0 {W} {H}" aria-hidden="true">
          {#each [[40, 30], [120, 80], [200, 24], [300, 64], [420, 30], [480, 96], [660, 40], [720, 90], [800, 24], [900, 70], [1000, 36], [1050, 100], [250, 120], [600, 120]] as [x, y], i (i)}
            <path
              d="M{x} {y - 4}L{x + 1.2} {y - 1.2}L{x + 4} {y}L{x + 1.2} {y + 1.2}L{x} {y + 4}L{x -
                1.2} {y + 1.2}L{x - 4} {y}L{x - 1.2} {y - 1.2}Z"
              class="star"
              class:move={!still && i % 3 === 0}
              style="--d: {i * 0.4}s"
            />
          {/each}
          <path d="M566 46a26 26 0 1 0 18 34a21 21 0 1 1 -18 -34Z" fill="#fde68a" />
          {#each [[90, 330], [300, 300], [760, 380], [1000, 660], [620, 560], [140, 820], [980, 360]] as [x, y], i (i)}
            <circle
              cx={x}
              cy={y}
              r="3.2"
              class="firefly"
              class:move={!still}
              style="--d: {i * 0.7}s"
            />
          {/each}
        </svg>
        {#if SkyArt && sky}
          <!-- Over the night's tint and sky (stars and fireflies glow at night), under the spell and the signs. -->
          <svg
            class="layer sky-item"
            viewBox="0 0 {W} {H}"
            aria-hidden="true"
            data-testid="world-sky"
            data-item={sky}
          >
            <!-- A sky in one piece fades out at the world's ends (no glass here, so a mask is safe). -->
            <defs>
              <linearGradient id="{uid}-sky-fade" x1="0" x2="1" y1="0" y2="0">
                <stop offset="0" stop-color="#fff" stop-opacity="0" />
                <stop offset={SKY_FADE} stop-color="#fff" />
                <stop offset={1 - SKY_FADE} stop-color="#fff" />
                <stop offset="1" stop-color="#fff" stop-opacity="0" />
              </linearGradient>
              <mask id="{uid}-sky-mask" maskUnits="userSpaceOnUse" x="0" y="0" width={W} height={H}>
                <rect width={W} height={H} fill="url(#{uid}-sky-fade)" />
              </mask>
            </defs>
            {#each skyItemSkies(sky) as pos, i (i)}
              <g mask={pos.across ? `url(#${uid}-sky-mask)` : undefined} data-sky={sky}>
                <g transform="translate({pos.x} {pos.y}) scale({pos.kx} {pos.ky})">
                  <SkyArt {still} {...SKY_ARGS[sky]} />
                </g>
              </g>
            {/each}
          </svg>
        {/if}
        {#if spells.length}
          <!-- Over the night's tint and sky (a spell glows at night too), under the signs. -->
          <svg
            class="layer spells"
            viewBox="0 0 {W} {H}"
            aria-hidden="true"
            data-testid="world-spells"
            data-spells={spells.join(' ')}
          >
            {#each spellSkies() as sky, i (i)}
              <g transform="translate({sky.x} {sky.y}) scale({sky.k})">
                <Spells {spells} {still} />
              </g>
            {/each}
          </svg>
        {/if}
      </div>
    </div>
  </div>

  {#if panX || panY}
    {@const l = panX ? neighbour(-1, 0) : null}
    {@const r = panX ? neighbour(1, 0) : null}
    {@const u = panY ? neighbour(0, -1) : null}
    {@const d = panY ? neighbour(0, 1) : null}
    <div class="signs" class:away={panning} data-testid="world-signs">
      {#if panX}<Signpost
          dir="here"
          label={getPlace(here).name}
          style="left: 50%; top: 8px; transform: translateX(-50%)"
          testid="world-here"
        />{/if}
      {#if l}<Signpost
          dir="left"
          label={l.name}
          style="left: 0; top: {signs.band}px"
          onclick={() => go(l.id)}
          testid="world-sign-left"
        />{/if}
      {#if r}<Signpost
          dir="right"
          label={r.name}
          style="right: 0; top: {signs.band}px"
          onclick={() => go(r.id)}
          testid="world-sign-right"
        />{/if}
      {#if u}<Signpost
          dir="up"
          label={u.name}
          style={panX
            ? `left: 50%; top: ${signs.band}px; transform: translateX(-50%)`
            : 'right: 8px; top: 8px'}
          onclick={() => go(u.id)}
          testid="world-sign-up"
        />{/if}
      {#if d}<Signpost
          dir="down"
          label={d.name}
          style={panX
            ? `left: 50%; top: ${signs.band}px; transform: translateX(-50%)`
            : 'left: 8px; bottom: 8px'}
          onclick={() => go(d.id)}
          testid="world-sign-down"
        />{/if}
    </div>
  {/if}
</div>

<style>
  .frame {
    position: relative;
    width: 100%;
    overflow: hidden;
    background: linear-gradient(#a5dcf7, #e6f6ff var(--horizon), #b7df95 var(--horizon), #86c46a);
  }
  :global(body.evening) .frame,
  :global(body.night) .frame {
    background: linear-gradient(#171542, #3b3480 var(--horizon), #3d5a52 var(--horizon), #34504a);
  }
  .viewport {
    width: 100%;
    height: 100%;
    overflow: auto;
    scroll-snap-type: both mandatory;
    overscroll-behavior: contain;
    scrollbar-width: none;
  }
  .viewport::-webkit-scrollbar {
    display: none;
  }
  .fits .viewport {
    overflow: hidden;
    scroll-snap-type: none;
  }
  /* While a can or a plant is carried the world pans freely; snapping comes back after. */
  .dragging .viewport {
    scroll-snap-type: none;
  }
  .sizer {
    position: relative;
    margin: 0 auto;
    overflow: hidden;
  }
  .fits .sizer {
    overflow: visible;
  }
  .snap {
    position: absolute;
    pointer-events: none;
    scroll-snap-align: end start;
  }
  .snap.far {
    scroll-snap-align: start start;
  }
  .world {
    position: absolute;
    left: 0;
    top: 0;
    width: 1080px;
    height: 1000px;
    transform-origin: 0 0;
  }
  .art {
    position: absolute;
    top: 0;
    left: -700px;
    width: calc(100% + 1400px);
    height: 100%;
  }
  .owl {
    position: absolute;
    pointer-events: none;
  }
  /* A drawing over the world in its own units: the home's front part, the spell. */
  .layer {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    overflow: visible;
    pointer-events: none;
  }
  .spells,
  .sky-item {
    z-index: 9;
  }
  button,
  a.hit {
    position: absolute;
    padding: 0;
    border: 0;
    background: none;
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
  }
  .hit {
    border-radius: 24px;
  }
  button:focus-visible,
  a.hit:focus-visible {
    outline: 4px solid var(--focus);
    outline-offset: 2px;
  }
  .wish {
    width: 60px;
    height: 52px;
    z-index: 4;
  }
  .wish svg {
    width: 100%;
    height: 100%;
    overflow: visible;
  }
  .gift {
    position: absolute;
    left: 50%;
    top: 40%;
    width: 30px;
    height: 34px;
    transform: translate(-50%, -50%);
    font-size: 24px;
    line-height: 34px;
  }
  .plate {
    position: absolute;
    z-index: 2;
    transform: translateX(-50%);
    padding: 3px 12px;
    border-radius: 8px;
    background: #dca86a;
    color: #3b1d06;
    font-family: var(--font-display);
    font-weight: 800;
    font-size: 18px;
    white-space: nowrap;
    box-shadow: 0 3px 0 #8a5326;
    pointer-events: none;
  }
  .bed {
    position: absolute;
  }
  .basket {
    width: 92px;
    height: 80px;
  }
  .basket svg {
    width: 100%;
    height: 100%;
    overflow: visible;
  }
  .count {
    position: absolute;
    right: -4px;
    top: 4px;
    min-width: 30px;
    height: 30px;
    padding: 0 6px;
    border-radius: 999px;
    background: #fff;
    color: #422006;
    font-family: var(--font-display);
    font-weight: 800;
    font-size: 18px;
    line-height: 30px;
    box-shadow: 0 2px 0 #8a5326;
  }
  .can {
    z-index: 6;
    cursor: grab;
    touch-action: none;
    /* Home again after pouring or letting go: the can flies back to its bed. */
    transition:
      left 0.45s ease-in-out,
      top 0.45s ease-in-out,
      transform 0.15s;
  }
  .can.lifted {
    cursor: grabbing;
    transition: transform 0.15s;
    transform: translateY(-10px) rotate(6deg) scale(1.08);
  }
  .can.lifted.pouring,
  .can.visiting {
    transform: translateY(-10px) rotate(26deg) scale(1.08);
  }
  .can .body {
    width: 100%;
    height: 100%;
    overflow: visible;
    filter: drop-shadow(0 6px 4px rgb(0 0 0 / 0.18));
  }
  .stream {
    position: absolute;
    right: -10%;
    top: 38%;
    width: 30px;
    height: 70px;
    transform: rotate(-26deg);
    pointer-events: none;
  }
  .stream i {
    position: absolute;
    left: calc(var(--i) * 6px);
    top: 0;
    width: 7px;
    height: 11px;
    border-radius: 50% 50% 50% 50% / 60% 60% 40% 40%;
    background: var(--water-drop);
    animation: stream 0.5s linear calc(var(--i) * 0.12s) infinite;
  }
  @keyframes stream {
    from {
      transform: translateY(0);
      opacity: 1;
    }
    to {
      transform: translateY(60px);
      opacity: 0;
    }
  }
  .drops {
    position: absolute;
    left: 50%;
    bottom: -18px;
    transform: translateX(-50%);
    display: flex;
    gap: 3px;
    padding: 3px 8px;
    border-radius: 999px;
    background: rgb(255 255 255 / 0.9);
  }
  .drops svg {
    width: 12px;
    height: 16px;
    fill: none;
    stroke: #0284c7;
    stroke-width: 1.6;
  }
  .drops svg.full {
    fill: var(--water-drop);
  }
  .fill {
    position: absolute;
    left: 50%;
    top: -14px;
    transform: translateX(-50%);
    white-space: nowrap;
    padding: 6px 12px;
    border-radius: 999px;
    background: #0369a1;
    color: #fff;
    font-family: var(--font-display);
    font-weight: 700;
    font-size: 16px;
    box-shadow: 0 3px 0 #075985;
  }
  .callout {
    position: absolute;
    z-index: 10;
    transform: translate(-30%, -100%);
    width: max-content;
    max-width: 230px;
    padding: 8px 14px;
    border-radius: 16px;
    background: #fff;
    color: #0c4a6e;
    font-family: var(--font-display);
    font-weight: 700;
    font-size: 17px;
    line-height: 1.2;
    box-shadow:
      0 0 0 3px var(--water-drop),
      0 6px 14px rgb(0 0 0 / 0.15);
    pointer-events: none;
  }
  .callout::after {
    content: '';
    position: absolute;
    left: 30%;
    bottom: -9px;
    border: 9px solid transparent;
    border-bottom: 0;
    border-top-color: #fff;
  }
  /* The signs over the window; while a tap pans the world they step away. */
  .signs {
    position: absolute;
    inset: 0;
    z-index: 20;
    pointer-events: none;
    transition: opacity 0.15s;
  }
  .signs > :global(*) {
    pointer-events: auto;
  }
  /* Away at once (no frame of the new names over the old place), back with a fade. */
  .signs.away {
    opacity: 0;
    transition: none;
  }
  .signs.away > :global(*) {
    pointer-events: none;
  }
  /* Night: the land under a moonlit tint (below the horizon), the stars, the moon and fireflies over it. */
  .night-tint,
  .night-sky {
    display: none;
    pointer-events: none;
  }
  /* Placed like the scenery (`.art`) with the same view box, so it covers the land's own outline. */
  .night-tint {
    position: absolute;
    top: 0;
    left: -700px;
    width: calc(100% + 1400px);
    height: 100%;
    z-index: 8;
    mix-blend-mode: multiply;
  }
  .night-sky {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    z-index: 9;
  }
  :global(body.evening) .night-tint,
  :global(body.night) .night-tint,
  :global(body.evening) .night-sky,
  :global(body.night) .night-sky {
    display: block;
  }
  .star {
    fill: #fde68a;
  }
  .firefly {
    fill: #fef08a;
  }
  .star.move,
  .firefly.move {
    animation: twinkle 2.8s ease-in-out var(--d) infinite;
  }
  @keyframes twinkle {
    0%,
    100% {
      opacity: 1;
    }
    50% {
      opacity: 0.3;
    }
  }
</style>

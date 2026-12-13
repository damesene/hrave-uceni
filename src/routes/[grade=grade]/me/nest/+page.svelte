<script lang="ts">
  import type { PageProps } from './$types';
  import AcornAmount from '#lib/components/AcornAmount.svelte';
  import AcornText from '#lib/components/AcornText.svelte';
  import Feedback from '#lib/components/Feedback.svelte';
  import NestScene from '#lib/components/NestScene.svelte';
  import OwlThought from '#lib/components/OwlThought.svelte';
  import { page } from '$app/state';
  import { tick } from 'svelte';
  import { playEffect } from '#lib/audio/effects.js';
  import { deviceOffset, localDayAt } from '#lib/economy/days.js';
  import { RECOLOR_PRICE, SPELL_GAMES_TODAY, SPELL_PRICE } from '#lib/economy/numbers.js';
  import { spellGamesLeft } from '#lib/economy/kinds/spell.js';
  import { destroySignal, sequence } from '#lib/lifecycle.js';
  import ItemPicture from '#lib/nest/art/ItemPicture.svelte';
  import {
    CATEGORIES,
    getItem,
    itemPlace,
    itemsIn,
    unlockText,
    type CategoryId,
    type NestItem,
  } from '#lib/nest/catalogue.js';
  import { HUES, hueName, hueOf, recolorable } from '#lib/nest/colors.js';
  import { fullness, FULLNESS_TEXT, THANKS, type Fullness } from '#lib/nest/food.js';
  import {
    activeSpell,
    activeSpells,
    castQuestion,
    getSpell,
    spellLockText,
    SPELLS,
    type SpellDef,
  } from '#lib/nest/spells.js';
  import {
    activateTrick,
    canBuy,
    deactivateTrick,
    emptyNest,
    inUse,
    takeOff,
    use,
    type NestState,
  } from '#lib/nest/state.js';
  import { MAX_ACTIVE_TRICKS, TRICK_MS, TRICKS } from '#lib/nest/tricks.js';
  import type { TrickName } from '#lib/nest/catalogue.js';
  import type { OwlAnimation } from '#lib/owl/owl.js';
  import { routes } from '#lib/routes.js';
  import { account, arrangeNest, buy, type ShopResult } from '#lib/state/account.svelte.js';
  import { animalsShown } from '#lib/state/garden.js';
  import { friendsOf } from '#lib/nest/animals.js';
  import AnimalPicture from '#lib/nest/art/AnimalPicture.svelte';
  import { askText, DONE_TEXT, PUT_ON, TAKE_OFF, VERBS } from '#lib/nest/verbs.js';
  import { after, delay } from '#lib/utils.js';
  import { hideThought, owlThought, thoughtHref } from '#lib/state/thought.js';

  /**
   * The owl's nest (accounts plan, A18, F6), opened from her tree in the
   * world: the zoomed scene with her worn things, decorations, today's spell,
   * tricks and her tamed friends. Things for her open from here with a tap
   * ("🎁 Věci pro sovu"), the same on every screen: fixed prices shown up
   * front, a confirm step with the kind's verb (`verbs.ts`: "Získat", "Dát
   * sově", "Zakouzlit", "Přebarvit"; one request each, `buy`), putting on and
   * "Sundat" for free (riding with the next results batch, `arrangeNest`),
   * the tricks as three slots. After getting something, a spell or a trick,
   * the scene scrolls into view so its effect is seen. Logged in only.
   */
  let { data }: PageProps = $props();

  const wallet = $derived(account.wallet);
  const nest = $derived<NestState>(wallet?.nest ?? emptyNest());
  const balance = $derived(wallet?.acorns ?? 0);
  const stats = $derived(account.stats ?? { knownWords: 0, knownFacts: 0, games: 0, stickers: 0 });

  let tab = $state<CategoryId>('wear');
  /** The things for the owl, opened from the nest with a tap. */
  let things = $state(false);
  let scene = $state<HTMLElement>();
  const friends = $derived(friendsOf(animalsShown()));
  /** The scene in view, so what just happened is seen (smoothly, at once with reduced motion). */
  function sceneInView() {
    const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    void tick().then(() =>
      scene?.scrollIntoView({ block: 'nearest', behavior: smooth ? 'smooth' : 'instant' }),
    );
  }
  function openThings() {
    things = true;
    void tick().then(() =>
      document.getElementById('nest-things')?.scrollIntoView({ block: 'nearest' }),
    );
  }
  /**
   * The tab to open: `?tab=food`, or `?item=<id>` (the owl's thought about a
   * thing: its tab, the card shown); also when the thought is tapped here.
   */
  $effect(() => {
    const params = page.url.searchParams;
    const asked = getItem(params.get('item') ?? '');
    const askedTab = CATEGORIES.find((c) => c.id === params.get('tab'))?.id;
    const next = asked?.category ?? askedTab;
    if (!next) return;
    tab = next;
    things = true;
    if (asked)
      void tick().then(() =>
        document
          .querySelector(`[data-testid="nest-item-${asked.id}"]`)
          ?.scrollIntoView({ block: 'center' }),
      );
  });
  let message = $state<{ kind: 'right' | 'info'; text: string } | null>(null);
  /** What the confirm dialog asks about: an item or a spell. */
  let confirming = $state<
    { kind: 'item'; item: NestItem } | { kind: 'spell'; spell: SpellDef } | null
  >(null);
  let dialog = $state<HTMLDialogElement>();
  /** The thing whose colour is being chosen. */
  let painting = $state<NestItem | null>(null);
  let palette = $state<HTMLDialogElement>();
  let busy = $state(false);

  let play = $state<OwlAnimation | null>(null);
  let run = $state(0);
  /** A trick's show is on (its pose, particles and shout), for `TRICK_MS` a time. */
  let showing = $state(false);
  /**
   * A fourth trick to make active (just bought, or tapped "Zapnout" with three
   * on): the dialog asks which active one it replaces.
   */
  let swapping = $state<NestItem | null>(null);
  let swapDialog = $state<HTMLDialogElement>();
  let eating = $state<string | null>(null);
  let trickIndex = -1;
  let now = $state(Date.now());

  const destroyed = destroySignal();
  const meal = sequence(destroyed);
  const act = sequence(destroyed);

  // The time moves on (spells end at midnight, the owl gets peckish): a look each half minute.
  $effect(() => {
    const tick = setInterval(() => (now = Date.now()), 30_000);
    return () => clearInterval(tick);
  });

  /** The owl's one thought (a wish, the garden, hunger). */
  const thought = $derived(owlThought(now));
  const today = $derived(localDayAt(now, deviceOffset(new Date(now))));
  const spellsOn = $derived(activeSpells(nest, today));
  /** The one spell on today (one at a time): casting another asks to swap it. */
  const spellOn = $derived(getSpell(activeSpell(nest, today) ?? '') ?? null);
  /** Games still to finish today before a spell (the queue's games counted, as `buy` sends them first). */
  const spellLeft = $derived(wallet ? spellGamesLeft(wallet, today) : SPELL_GAMES_TODAY);
  const mood: Record<Fullness, string> = { full: '😊', content: '🙂', peckish: '🫐' };
  const feeling = $derived(fullness(nest, now));
  const items = $derived(itemsIn(tab));
  /** The active tricks, played in turn when the owl is tapped (at most three). */
  const tricks = $derived(
    nest.tricks.map((id) => getItem(id)).filter((i) => i?.category === 'tricks') as NestItem[],
  );

  /** What a card shows: why it cannot be bought, or what can be done with it. */
  function cardState(item: NestItem) {
    if (item.category !== 'food' && nest.owned.includes(item.id))
      return inUse(nest, item.id) ? 'used' : 'owned';
    const check = canBuy(nest, item, balance, stats);
    if (check.ok) return 'buy';
    return check.reason === 'owned' || check.reason === 'unknown' ? 'owned' : check.reason;
  }

  function ask(next: NonNullable<typeof confirming>) {
    message = null;
    confirming = next;
    dialog?.showModal();
  }

  function close() {
    dialog?.close();
    confirming = null;
  }

  /** A purchase that did not go through: a calm line, nothing taken. */
  function notNow(result: ShopResult) {
    if (result.ok) return false;
    message = {
      kind: 'info',
      text:
        result.reason === 'short'
          ? 'Na to ještě nemáš dost žaludů.'
          : 'Teď to nejde, zkus to za chvilku.',
    };
    return true;
  }

  async function confirmBuy() {
    const asked = confirming;
    close();
    if (!asked || busy) return;
    busy = true;
    if (asked.kind === 'spell') {
      const result = await buy(data.grade, 'spell', { spell: asked.spell.id });
      busy = false;
      if (notNow(result)) return;
      message = { kind: 'right', text: DONE_TEXT.spell };
      sceneInView();
      return;
    }
    const item = asked.item;
    const result = await buy(data.grade, item.category === 'food' ? 'food' : 'item', {
      item: item.id,
    });
    busy = false;
    if (notNow(result)) return;
    sceneInView();
    if (item.category === 'food') {
      feedOwl(item.id);
      return;
    }
    // Things got are on or in the nest at once (the purchase put them there).
    message = { kind: 'right', text: DONE_TEXT.item };
    if (item.category === 'tricks') {
      // A new trick plays twice; with three active already, which one it replaces.
      void show(item.trick, 2);
      if (!nest.tricks.includes(item.id)) askSwap(item);
    }
  }

  function feedOwl(id: string) {
    now = Date.now();
    eating = id;
    play = null;
    showing = false;
    act.start();
    run++;
    message = { kind: 'info', text: THANKS };
    const signal = meal.start();
    after(
      2500,
      () => {
        eating = null;
        run++;
      },
      signal,
    );
  }

  /** The nest arranged (free): shown at once, sent with the next results batch. */
  function arranged(state: NestState) {
    arrangeNest({ worn: state.worn, placed: state.placed, tricks: state.tricks });
  }

  /** Put on or take off (free); a trick made active or put aside. */
  function toggle(item: NestItem) {
    message = null;
    if (item.category === 'tricks' && !inUse(nest, item.id) && tricks.length >= MAX_ACTIVE_TRICKS)
      return askSwap(item);
    const changed =
      item.category === 'tricks'
        ? inUse(nest, item.id)
          ? deactivateTrick(nest, item.id)
          : activateTrick(nest, item.id)
        : inUse(nest, item.id)
          ? takeOff(nest, item.id)
          : use(nest, item.id);
    if (!changed.ok) return;
    arranged(changed.state);
    sceneInView();
  }

  function askSwap(item: NestItem) {
    swapping = item;
    swapDialog?.showModal();
  }

  function closeSwap() {
    swapDialog?.close();
    swapping = null;
  }

  /** The new trick in place of an active one (free), or kept aside ("Nechat neaktivní"). */
  function swap(replace: string | null) {
    const item = swapping;
    closeSwap();
    if (!item || replace === null) return;
    const changed = activateTrick(nest, item.id, replace);
    if (changed.ok) arranged(changed.state);
    sceneInView();
  }

  function openPalette(item: NestItem) {
    message = null;
    painting = item;
    palette?.showModal();
  }

  function closePalette() {
    palette?.close();
    painting = null;
  }

  /** A colour chosen: one acorn, at once (the dialog said the price). */
  async function recolor(hue: number) {
    const item = painting;
    if (!item || busy || hueOf(nest, item.id) === hue) return;
    busy = true;
    const result = await buy(data.grade, 'recolor', { item: item.id, hue });
    busy = false;
    if (notNow(result)) closePalette();
  }

  /**
   * A trick's show, `times` in a row: the owl's motion, her pose, particles,
   * a shout and its sound, `TRICK_MS` each. A tap meanwhile starts the next.
   */
  async function show(trick: TrickName, times = 1) {
    if (eating) return;
    sceneInView();
    // The next tap goes on from this trick.
    trickIndex = tricks.findIndex((t) => t.category === 'tricks' && t.trick === trick);
    const signal = act.start();
    for (let i = 0; i < times; i++) {
      play = trick;
      showing = true;
      run++;
      void playEffect(TRICKS[trick].effect, signal);
      if ((await delay(TRICK_MS, signal)) !== 'done') return;
    }
    showing = false;
  }

  /** Tapping the owl: her tricks one after another. */
  function owlTapped() {
    if (!tricks.length || eating) return;
    trickIndex = (trickIndex + 1) % tricks.length;
    const item = tricks[trickIndex];
    if (item.category === 'tricks') void show(item.trick);
  }

  /** Putting on has the thing's own word; taking off is always "Sundat" (one verb). */
  function useLabel(item: NestItem, used: boolean): string {
    if (used) return TAKE_OFF;
    if (item.category === 'home') return 'Bydlet tady';
    if (item.category === 'tricks' || item.category === 'bubbles') return PUT_ON;
    if (itemPlace(item) === 'owl') return 'Nasadit';
    return 'Dát do hnízda';
  }

  /** Arrow keys move between the tabs (the tabs pattern). */
  function tabKey(e: KeyboardEvent) {
    const i = CATEGORIES.findIndex((c) => c.id === tab);
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    tab = CATEGORIES[(i + step + CATEGORIES.length) % CATEGORIES.length].id;
    document.getElementById(`nest-tab-${tab}`)?.focus();
  }
</script>

<svelte:head>
  <title>Hravé učení: hnízdo</title>
</svelte:head>

{#snippet short(missing: number, id: string)}
  <!-- One inline run: the note is a flex box, which would drop the space before the amount. -->
  <span class="note" data-testid="nest-short-{id}">
    <span>Ještě nasbírej <AcornAmount n={missing} /></span>
  </span>
{/snippet}

<div class="page" data-testid="nest">
  <div class="layout" class:open={things}>
    <section class="home" aria-label="Hnízdo">
      <div class="scene-wrap" bind:this={scene}>
        <NestScene
          state={nest}
          {play}
          {run}
          {showing}
          {eating}
          spells={spellsOn}
          onowl={owlTapped}
        />
        {#if friends.length}
          <ul class="friends" aria-label="Kamarádi u hnízda">
            {#each friends.slice(0, 6) as id (id)}
              <li data-testid="nest-friend-{id}">
                <AnimalPicture {id} />
              </li>
            {/each}
          </ul>
        {/if}
        {#if thought && !showing}
          <div class="nest-thought">
            <OwlThought
              {thought}
              href={thoughtHref(data.grade, thought.target)}
              place="scene"
              onhide={() => hideThought()}
            />
          </div>
        {/if}
      </div>
      <p class="feeling" data-testid="nest-fullness" data-fullness={feeling}>
        {FULLNESS_TEXT[feeling]}&nbsp;{mood[feeling]}
      </p>
      <div class="message" aria-live="polite">
        {#if message}
          <Feedback kind={message.kind} text={message.text} testid="nest-message" />
        {/if}
      </div>
      <nav class="outside" aria-label="Kolem hnízda">
        {#if !things}
          <button
            class="btn btn-primary"
            type="button"
            onclick={openThings}
            aria-expanded="false"
            aria-controls="nest-things"
            data-testid="nest-open-things"
          >
            🎁 Věci pro sovu
          </button>
        {/if}
        <a
          class="btn btn-secondary"
          href={routes.garden(data.grade, { place: 'nest' })}
          data-testid="nest-world"
        >
          🌳 Ven ze hnízda
        </a>
      </nav>
    </section>

    {#if things}
      <section class="shop" id="nest-things" aria-label="Věci pro sovu" data-testid="nest-things">
        <div class="things-head">
          <h2>🎁 Věci pro sovu</h2>
          <button
            class="btn btn-quiet btn-sm"
            type="button"
            onclick={() => (things = false)}
            data-testid="nest-close-things"
          >
            Zavřít
          </button>
        </div>
        <div class="tabs" role="tablist" aria-label="Druhy věcí" tabindex="-1" onkeydown={tabKey}>
          {#each CATEGORIES as category (category.id)}
            <button
              id="nest-tab-{category.id}"
              class="tab"
              class:active={tab === category.id}
              role="tab"
              type="button"
              aria-selected={tab === category.id}
              aria-controls="nest-items"
              tabindex={tab === category.id ? 0 : -1}
              onclick={() => (tab = category.id)}
              data-testid="nest-tab-{category.id}"
            >
              <span class="tab-icon" aria-hidden="true">{category.emoji}</span>
              <span class="tab-name">{category.name}</span>
            </button>
          {/each}
        </div>

        <div id="nest-items" role="tabpanel" aria-labelledby="nest-tab-{tab}" tabindex="0">
          {#if tab === 'tricks'}
            <div class="slots" data-testid="nest-tricks-note" data-active={tricks.length}>
              <p>Sova předvádí {MAX_ACTIVE_TRICKS} triky:</p>
              <ol>
                {#each Array.from({ length: MAX_ACTIVE_TRICKS }, (_, i) => tricks[i]) as t, i (i)}
                  <li
                    class="slot"
                    class:is-empty={!t}
                    data-testid="nest-slot-{i}"
                    data-trick={t?.id ?? ''}
                  >
                    {#if t}
                      <span class="slot-picture"><ItemPicture id={t.id} /></span>
                      <span class="slot-name">{t.name}</span>
                    {:else}
                      <span class="slot-name note">volné místo</span>
                    {/if}
                  </li>
                {/each}
              </ol>
            </div>
          {/if}
          <ul class="items" data-testid="nest-items">
            {#each items as item (item.id)}
              {@const s = cardState(item)}
              <li
                class="item glass"
                class:is-chosen={s === 'used'}
                data-testid="nest-item-{item.id}"
                data-state={s}
              >
                <span
                  class="picture"
                  class:scenic={item.category === 'home' || item.category === 'sky'}
                >
                  <ItemPicture id={item.id} hue={hueOf(nest, item.id)} />
                </span>
                <span class="name">{item.name}</span>
                {#if s === 'used' || s === 'owned'}
                  <div class="owned-actions">
                    {#if item.category === 'home' && s === 'used'}
                      <span class="note">Tady bydlíš ✓</span>
                    {:else}
                      <button
                        class="btn btn-secondary use"
                        type="button"
                        onclick={() => toggle(item)}
                        disabled={item.category === 'tricks' && s === 'used' && tricks.length <= 1}
                        data-testid="nest-use-{item.id}"
                      >
                        {useLabel(item, s === 'used')}
                      </button>
                    {/if}
                    {#if item.category === 'tricks'}
                      <button
                        class="btn btn-secondary paint"
                        type="button"
                        aria-label="Předvést: {item.name}"
                        onclick={() => show(item.trick)}
                        data-testid="nest-show-{item.id}"
                      >
                        ▶️
                      </button>
                    {/if}
                    {#if recolorable(item)}
                      <button
                        class="btn btn-secondary paint"
                        type="button"
                        aria-label="Přebarvit: {item.name}"
                        onclick={() => openPalette(item)}
                        data-testid="nest-paint-{item.id}"
                      >
                        🎨
                      </button>
                    {/if}
                  </div>
                {:else}
                  <span class="price" data-testid="nest-price-{item.id}">
                    <AcornAmount n={item.price} />
                  </span>
                  {#if s === 'buy'}
                    <button
                      class="btn btn-primary btn-block"
                      type="button"
                      onclick={() => ask({ kind: 'item', item })}
                      disabled={busy}
                      data-testid="nest-buy-{item.id}"
                    >
                      {item.category === 'food' ? VERBS.food : VERBS.item}
                    </button>
                  {:else if s === 'short'}
                    {@render short(item.price - balance, item.id)}
                  {:else if s === 'locked'}
                    <span class="note" data-testid="nest-locked-{item.id}">
                      🔒 {unlockText(item.unlock)}
                    </span>
                  {:else if s === 'needs' && item.requires}
                    <span class="note">Nejdřív {getItem(item.requires)?.name.toLowerCase()}</span>
                  {/if}
                {/if}
              </li>
            {/each}
            {#if tab === 'sky'}
              <li class="spells-title"><h2>Kouzla na dnešek</h2></li>
              {#each SPELLS as spell (spell.id)}
                {@const on = spellsOn.includes(spell.id)}
                <li
                  class="item glass"
                  class:is-chosen={on}
                  data-testid="nest-spell-{spell.id}"
                  data-state={on
                    ? 'used'
                    : spellLeft > 0
                      ? 'locked'
                      : balance >= SPELL_PRICE
                        ? 'buy'
                        : 'short'}
                >
                  <span class="picture spell-picture" aria-hidden="true">{spell.emoji}</span>
                  <span class="name">{spell.name}</span>
                  {#if on}
                    <span class="note">Kouzlí do půlnoci ✨</span>
                  {:else}
                    <span class="price"><AcornAmount n={SPELL_PRICE} /></span>
                    {#if spellLeft > 0}
                      <span class="note" data-testid="nest-spell-locked-{spell.id}">
                        🔒 {spellLockText(SPELL_GAMES_TODAY, spellLeft)}
                      </span>
                    {:else if balance >= SPELL_PRICE}
                      <button
                        class="btn btn-primary btn-block"
                        type="button"
                        onclick={() => ask({ kind: 'spell', spell })}
                        disabled={busy}
                        data-testid="nest-cast-{spell.id}"
                      >
                        {VERBS.spell}
                      </button>
                    {:else}
                      {@render short(SPELL_PRICE - balance, spell.id)}
                    {/if}
                  {/if}
                </li>
              {/each}
            {/if}
          </ul>
        </div>
      </section>
    {/if}
  </div>

  <dialog
    bind:this={dialog}
    class="confirm glass"
    aria-labelledby="nest-confirm-title"
    onclose={() => (confirming = null)}
    data-testid="nest-confirm"
  >
    {#if confirming}
      {#if confirming.kind === 'item'}
        <span class="picture big"><ItemPicture id={confirming.item.id} /></span>
        <h2 id="nest-confirm-title">
          <AcornText
            text={askText(
              confirming.item.category === 'food' ? 'food' : 'item',
              confirming.item.accusative,
              confirming.item.price,
            )}
          />
        </h2>
      {:else}
        <span class="picture big spell-picture" aria-hidden="true">{confirming.spell.emoji}</span>
        <h2 id="nest-confirm-title" data-testid="nest-confirm-spell">
          <AcornText text={castQuestion(confirming.spell, spellOn, SPELL_PRICE)} />
        </h2>
        <p class="hint">
          {spellOn && spellOn.id !== confirming.spell.id
            ? `${spellOn.name} skončí. Nové kouzlo vydrží do půlnoci.`
            : 'Kouzlo vydrží do půlnoci.'}
        </p>
      {/if}
      <div class="actions">
        <button class="btn btn-secondary" type="button" onclick={close} data-testid="nest-no">
          Ne
        </button>
        <button class="btn btn-primary" type="button" onclick={confirmBuy} data-testid="nest-yes">
          {confirming.kind === 'spell'
            ? spellOn && spellOn.id !== confirming.spell.id
              ? 'Vyměnit'
              : VERBS.spell
            : confirming.item.category === 'food'
              ? VERBS.food
              : VERBS.item}
        </button>
      </div>
    {/if}
  </dialog>

  <dialog
    bind:this={swapDialog}
    class="confirm glass"
    aria-labelledby="nest-swap-title"
    onclose={() => (swapping = null)}
    data-testid="nest-swap"
  >
    {#if swapping}
      <span class="picture big"><ItemPicture id={swapping.id} /></span>
      <h2 id="nest-swap-title">Místo kterého triku?</h2>
      <p class="hint">Sova předvádí nejvíc {MAX_ACTIVE_TRICKS} triky.</p>
      <div class="swap-choices">
        {#each tricks as active (active.id)}
          <button
            class="btn btn-secondary"
            type="button"
            onclick={() => swap(active.id)}
            data-testid="nest-swap-{active.id}"
          >
            Místo: {active.name}
          </button>
        {/each}
      </div>
      <div class="actions">
        <button
          class="btn btn-quiet"
          type="button"
          onclick={() => swap(null)}
          data-testid="nest-swap-keep"
        >
          Nechat neaktivní
        </button>
      </div>
    {/if}
  </dialog>

  <dialog
    bind:this={palette}
    class="confirm palette glass"
    aria-labelledby="nest-palette-title"
    onclose={() => (painting = null)}
    data-testid="nest-palette"
  >
    {#if painting}
      {@const current = hueOf(nest, painting.id)}
      <h2 id="nest-palette-title">Barva: {painting.name.toLowerCase()}</h2>
      <p class="hint">{VERBS.recolor}: každá změna stojí <AcornAmount n={RECOLOR_PRICE} /></p>
      <div class="swatches">
        {#each HUES as _, hue (hue)}
          <button
            class="swatch"
            class:is-chosen={hue === current}
            type="button"
            aria-label={hueName(hue)}
            aria-pressed={hue === current}
            disabled={busy || (hue !== current && balance < RECOLOR_PRICE)}
            onclick={() => recolor(hue)}
            data-testid="nest-hue-{hue}"
          >
            <ItemPicture id={painting.id} {hue} />
          </button>
        {/each}
      </div>
      {#if balance < RECOLOR_PRICE}
        <p class="hint" data-testid="nest-palette-short">
          Ještě nasbírej <AcornAmount n={RECOLOR_PRICE - balance} />
        </p>
      {/if}
      <div class="actions">
        <button
          class="btn btn-primary"
          type="button"
          onclick={closePalette}
          data-testid="nest-palette-done"
        >
          Hotovo
        </button>
      </div>
    {/if}
  </dialog>
</div>

<style>
  .page {
    max-width: 1180px;
    margin: 0 auto;
    padding: 12px 16px 32px;
    color: var(--text);
  }

  .layout {
    display: grid;
    gap: 16px;
    margin-top: 12px;
  }
  /* The owl's thought over the scene's top left corner, clear of her head and speech bubble. */
  .scene-wrap {
    position: relative;
  }
  .nest-thought {
    position: absolute;
    left: 4%;
    top: 5%;
    width: min(50%, 250px);
    z-index: 1;
  }
  @media (min-width: 760px) {
    .nest-thought {
      top: 12%;
    }
  }
  /* Wide or on its side: the nest beside the shop, staying in view while the shop scrolls. */
  .layout:not(.open) .home {
    width: 100%;
    max-width: 720px;
    margin: 0 auto;
  }
  @media (min-width: 760px) {
    .layout.open {
      grid-template-columns: minmax(0, 5fr) minmax(0, 6fr);
      align-items: start;
    }
    .home {
      position: sticky;
      top: 12px;
    }
  }
  @media (min-width: 760px) and (max-height: 500px) {
    .home {
      max-width: calc((100svh - 130px) * 4 / 3);
    }
  }

  .friends {
    position: absolute;
    left: 2%;
    right: 2%;
    bottom: 1%;
    display: flex;
    justify-content: flex-end;
    gap: 2px;
    margin: 0;
    padding: 0;
    list-style: none;
    pointer-events: none;
  }
  .friends li {
    width: min(14%, 74px);
    aspect-ratio: 1;
  }
  .things-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin-bottom: 8px;
  }
  .things-head h2 {
    font-family: var(--font-display);
    font-size: var(--fs-xl);
  }
  .slots p {
    font-weight: 700;
    color: var(--text-light);
    margin: 0 0 6px;
  }
  .slots ol {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 8px;
    margin: 0 0 12px;
    padding: 0;
    list-style: none;
  }
  .slot {
    display: grid;
    justify-items: center;
    gap: 2px;
    min-height: 92px;
    padding: 6px;
    border-radius: var(--radius-md);
    background: var(--card-solid);
    border: 2px solid var(--border-strong);
    text-align: center;
    font-weight: 800;
    font-size: var(--fs-sm);
  }
  .slot-picture {
    width: 52px;
    height: 52px;
  }
  .feeling {
    margin-top: 8px;
    text-align: center;
    font-weight: 700;
    color: var(--text-light);
  }
  .message {
    display: flex;
    justify-content: center;
    min-height: 8px;
    margin-top: 6px;
  }

  .outside {
    display: flex;
    justify-content: center;
    gap: 8px;
    margin-top: 6px;
  }

  .tabs {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 6px;
  }
  .tab {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 2px;
    min-height: 64px;
    padding: 4px 2px;
    border-radius: var(--radius-md);
    border: 2px solid var(--border);
    background: var(--card-solid);
    color: var(--text);
    font: inherit;
    cursor: pointer;
  }
  .tab.active {
    border-color: var(--subject-accent);
    box-shadow: inset 0 -4px 0 var(--subject-accent);
  }
  .tab-icon {
    font-size: 1.6rem;
    line-height: 1;
  }
  .tab-name {
    font-size: var(--fs-xs);
    font-weight: 700;
    line-height: 1.15;
    text-align: center;
  }

  .items {
    list-style: none;
    margin: 12px 0 0;
    padding: 0;
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
    gap: 10px;
  }
  .item {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    padding: 10px;
    border-radius: var(--radius-lg);
    text-align: center;
  }
  .picture {
    display: block;
    width: 100%;
    height: 76px;
  }
  /* A home or a sky: the whole scene, as large as the card allows. */
  .picture.scenic {
    height: 104px;
  }
  .picture.big {
    width: 140px;
    height: 104px;
    margin: 0 auto;
  }
  .name {
    font-family: var(--font-display);
    font-size: var(--fs-md);
    font-weight: 700;
    line-height: 1.2;
  }
  .price {
    font-weight: 800;
  }
  .note {
    margin-top: auto;
    font-size: var(--fs-sm);
    font-weight: 700;
    color: var(--text-light);
    min-height: 48px;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .item .btn {
    margin-top: auto;
  }
  .owned-actions {
    display: flex;
    gap: 6px;
    width: 100%;
    margin-top: auto;
  }
  .owned-actions .use {
    flex: 1;
    min-width: 0;
  }
  .owned-actions .note {
    flex: 1;
  }
  .owned-actions .paint {
    flex: none;
    width: 48px;
    padding: 0;
    font-size: 1.3rem;
  }
  .spells-title {
    grid-column: 1 / -1;
    margin-top: 6px;
  }
  .spells-title h2 {
    font-family: var(--font-display);
    font-size: var(--fs-lg);
    line-height: 1.2;
  }
  .spell-picture {
    display: grid;
    place-items: center;
    font-size: 2.6rem;
    line-height: 1;
  }
  .hint {
    margin-top: 6px;
    font-weight: 700;
    color: var(--text-light);
  }
  .swatches {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 8px;
    margin-top: 12px;
  }
  .swatch {
    height: 72px;
    padding: 6px;
    border-radius: var(--radius-md);
    border: 2px solid var(--border);
    background: var(--card-solid);
    cursor: pointer;
  }
  /* Short of acorns the line under the swatches says so; they keep their look. */
  .swatch:disabled {
    cursor: default;
  }

  .confirm {
    margin: auto;
    width: min(92vw, 360px);
    padding: 18px;
    border-radius: var(--radius-lg);
    color: var(--text);
    text-align: center;
  }
  .confirm::backdrop {
    background: rgb(0 0 0 / 0.35);
  }
  .swap-choices {
    display: grid;
    gap: 8px;
    margin-top: 12px;
  }
  .confirm h2 {
    margin-top: 8px;
    font-family: var(--font-display);
    font-size: var(--fs-xl);
    line-height: 1.25;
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
    .items {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
</style>

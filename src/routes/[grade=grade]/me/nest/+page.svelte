<script lang="ts">
  import type { PageProps } from './$types';
  import Feedback from '#lib/components/Feedback.svelte';
  import NestScene from '#lib/components/NestScene.svelte';
  import { playEffect } from '#lib/audio/effects.js';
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
  import { fullness, FULLNESS_TEXT, THANKS, type Fullness } from '#lib/nest/food.js';
  import { canBuy, inUse, takeOff, use, type NestState } from '#lib/nest/state.js';
  import type { OwlAnimation } from '#lib/owl/owl.js';
  import { routes } from '#lib/routes.js';
  import { account } from '#lib/state/account.svelte.js';
  import { after } from '#lib/utils.js';

  /**
   * The owl's nest and shop (accounts plan, A18): a standalone mini-game over a
   * NestStore. Fixed prices shown up front, a confirm step before buying,
   * putting on and taking off for free, locked items saying what unlocks them,
   * food that the owl enjoys whenever she gets it. No link leads here yet (F6).
   */
  let { data }: PageProps = $props();

  // The page owns the nest from here on; the store only keeps it.
  // svelte-ignore state_referenced_locally
  const store = data.store;
  // svelte-ignore state_referenced_locally
  let nest = $state<NestState>(data.nest.state);
  // svelte-ignore state_referenced_locally
  let balance = $state(data.nest.balance);
  // svelte-ignore state_referenced_locally
  const stats = data.nest.stats;

  let tab = $state<CategoryId>('wear');
  let message = $state<{ kind: 'right' | 'info'; text: string } | null>(null);
  let confirming = $state<NestItem | null>(null);
  let dialog = $state<HTMLDialogElement>();
  let busy = $state(false);

  let play = $state<OwlAnimation | null>(null);
  let run = $state(0);
  let eating = $state<string | null>(null);
  let trickIndex = -1;
  let now = $state(Date.now());

  const destroyed = destroySignal();
  const meal = sequence(destroyed);

  const mood: Record<Fullness, string> = { full: '😊', content: '🙂', peckish: '🫐' };
  const feeling = $derived(fullness(nest, now));
  const items = $derived(itemsIn(tab));
  const tricks = $derived(
    itemsIn('tricks').filter((i) => i.category === 'tricks' && nest.owned.includes(i.id)),
  );
  const back = $derived(account.loggedIn ? routes.me(data.grade) : routes.gradeHome(data.grade));

  /** What a card shows: why it cannot be bought, or what can be done with it. */
  function cardState(item: NestItem) {
    if (item.category !== 'food' && nest.owned.includes(item.id))
      return inUse(nest, item.id) ? 'used' : 'owned';
    const check = canBuy(nest, item, balance, stats);
    if (check.ok) return 'buy';
    return check.reason === 'owned' || check.reason === 'unknown' ? 'owned' : check.reason;
  }

  const missing = (item: NestItem) => item.price - balance;

  function ask(item: NestItem) {
    message = null;
    confirming = item;
    dialog?.showModal();
  }

  function close() {
    dialog?.close();
    confirming = null;
  }

  async function confirmBuy() {
    const item = confirming;
    close();
    if (!item || busy) return;
    busy = true;
    const result = await store.buy(item.id);
    busy = false;
    if (!result.ok) {
      message = { kind: 'info', text: 'Tohle teď koupit nejde.' };
      return;
    }
    nest = result.state;
    balance = result.balance;
    if (item.category === 'food') {
      feedOwl(item.id);
      return;
    }
    if (item.category === 'tricks') {
      show(item.trick);
    } else {
      const changed = use(nest, item.id);
      if (changed.ok) nest = changed.state;
      void store.save(nest);
    }
    message = { kind: 'right', text: 'Hurá, koupeno! 🎉' };
  }

  function feedOwl(id: string) {
    now = Date.now();
    eating = id;
    play = null;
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

  function toggle(item: NestItem) {
    message = null;
    const changed = inUse(nest, item.id) ? takeOff(nest, item.id) : use(nest, item.id);
    if (!changed.ok) return;
    nest = changed.state;
    void store.save(nest);
  }

  function show(trick: OwlAnimation) {
    if (eating) return;
    // The next tap goes on from this trick.
    trickIndex = tricks.findIndex((t) => t.category === 'tricks' && t.trick === trick);
    play = trick;
    run++;
    if (trick === 'hoot') void playEffect('hoot', destroyed);
  }

  /** Tapping the owl: her tricks one after another. */
  function owlTapped() {
    if (!tricks.length || eating) return;
    trickIndex = (trickIndex + 1) % tricks.length;
    const item = tricks[trickIndex];
    if (item.category === 'tricks') show(item.trick);
  }

  function useLabel(item: NestItem, used: boolean): string {
    if (item.category === 'tricks') return 'Předvést';
    if (item.category === 'home') return 'Bydlet tady';
    if (item.category === 'bubbles') return used ? 'Schovat' : 'Vybrat';
    if (itemPlace(item) === 'owl') return used ? 'Sundat' : 'Nasadit';
    return used ? 'Uklidit' : 'Dát do hnízda';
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

<div class="page" data-testid="nest">
  <header class="top">
    <a class="btn btn-secondary btn-sm" href={back} data-testid="nest-back">⬅ Zpět</a>
    <h1>Hnízdo</h1>
    <span
      class="balance"
      data-testid="nest-balance"
      data-balance={balance}
      aria-label="Máš {balance} žaludů"
    >
      🌰 {balance}
    </span>
  </header>
  {#if store.demo}
    <p class="demo" data-testid="nest-demo">Ukázka: žaludy jen na zkoušku</p>
  {/if}

  <div class="layout">
    <section class="home" aria-label="Hnízdo">
      <NestScene state={nest} {play} {run} {eating} onowl={owlTapped} />
      <p class="feeling" data-testid="nest-fullness" data-fullness={feeling}>
        {FULLNESS_TEXT[feeling]}&nbsp;{mood[feeling]}
      </p>
      <div class="message" aria-live="polite">
        {#if message}
          <Feedback kind={message.kind} text={message.text} testid="nest-message" />
        {/if}
      </div>
      {#if account.loggedIn}
        <!-- F6b: the garden and the feeder (they need the games the account recorded). -->
        <nav class="outside" aria-label="Kolem hnízda">
          <a
            class="btn btn-secondary btn-sm"
            href={routes.garden(data.grade)}
            data-testid="nest-garden"
          >
            🌻 Zahrádka
          </a>
          <a
            class="btn btn-secondary btn-sm"
            href={routes.feeder(data.grade)}
            data-testid="nest-feeder"
          >
            🐿️ Krmítko
          </a>
        </nav>
      {/if}
    </section>

    <section class="shop" aria-label="Obchod">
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
                <ItemPicture id={item.id} />
              </span>
              <span class="name">{item.name}</span>
              {#if s === 'used' || s === 'owned'}
                {#if item.category === 'home' && s === 'used'}
                  <span class="note">Tady bydlíš ✓</span>
                {:else}
                  <button
                    class="btn btn-secondary btn-block"
                    type="button"
                    onclick={() => (item.category === 'tricks' ? show(item.trick) : toggle(item))}
                    data-testid="nest-use-{item.id}"
                  >
                    {useLabel(item, s === 'used')}
                  </button>
                {/if}
              {:else}
                <span class="price" data-testid="nest-price-{item.id}">{item.price}&nbsp;🌰</span>
                {#if s === 'buy'}
                  <button
                    class="btn btn-primary btn-block"
                    type="button"
                    onclick={() => ask(item)}
                    disabled={busy}
                    data-testid="nest-buy-{item.id}"
                  >
                    {item.category === 'food' ? 'Nakrmit' : 'Koupit'}
                  </button>
                {:else if s === 'short'}
                  <span class="note" data-testid="nest-short-{item.id}">
                    Ještě nasbírej {missing(item)}&nbsp;🌰
                  </span>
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
        </ul>
      </div>
    </section>
  </div>

  <dialog
    bind:this={dialog}
    class="confirm glass"
    aria-labelledby="nest-confirm-title"
    onclose={() => (confirming = null)}
    data-testid="nest-confirm"
  >
    {#if confirming}
      <span class="picture big"><ItemPicture id={confirming.id} /></span>
      <h2 id="nest-confirm-title">
        {confirming.category === 'food' ? 'Koupit sově' : 'Koupit'}
        {confirming.accusative} za {confirming.price}&nbsp;🌰?
      </h2>
      <div class="actions">
        <button class="btn btn-secondary" type="button" onclick={close} data-testid="nest-no">
          Ne
        </button>
        <button class="btn btn-primary" type="button" onclick={confirmBuy} data-testid="nest-yes">
          Koupit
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
  .demo {
    margin-top: 4px;
    text-align: center;
    font-size: var(--fs-sm);
    font-weight: 700;
    color: var(--text-light);
  }

  .layout {
    display: grid;
    gap: 16px;
    margin-top: 12px;
  }
  /* Wide or on its side: the nest beside the shop, staying in view while the shop scrolls. */
  @media (min-width: 760px) {
    .layout {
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
    h1 {
      font-size: var(--fs-xl);
    }
    .items {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
</style>

<script lang="ts">
  import Feedback from '#lib/components/Feedback.svelte';
  import { deviceOffset, localDayAt } from '#lib/economy/days.js';
  import { VISITOR_ART } from '#lib/garden/art.js';
  import Feeder from '#lib/garden/art/Feeder.svelte';
  import VisitorPicture from '#lib/garden/art/VisitorPicture.svelte';
  import { getItem, unlocked, unlockText } from '#lib/nest/catalogue.js';
  import { VISITS_PAGE } from '#lib/nest/album.js';
  import {
    FEEDER_FOODS,
    getFeederFood,
    visitorToday,
    VISITORS,
    type FeederFood,
  } from '#lib/nest/feeder.js';
  import { isComplete, ownedOf, SETS } from '#lib/nest/sets.js';
  import { getWish, joyToday } from '#lib/nest/wishes.js';
  import { routes } from '#lib/routes.js';
  import { account, buy, changeGarden, type ShopResult } from '#lib/state/account.svelte.js';
  import { inBasket } from '#lib/garden/garden.js';
  import { PRODUCE } from '#lib/garden/seeds.js';
  import { feederShown, gardenShown, wishesShown } from '#lib/state/garden.js';
  import { nestNews, type NestNews } from '#lib/state/yard-news.js';
  import type { PageProps } from './$types';

  /**
   * The feeder and the friends (accounts plan, F6b): food in the feeder
   * brings its own visitor with the next game (never by chance), who stays
   * that day; a friend's wish now and then, fulfilled with a small gift;
   * sets of nest things. Everything here is wanted, never needed. All from
   * the wallet (synced); food and gifts are one request each (`buy`).
   */
  let { data }: PageProps = $props();

  const feeder = $derived(feederShown());
  const wishes = $derived(wishesShown());
  /** The garden's basket ("Garden v2"): produce can stand in for food and fulfil a wish, free. */
  const garden = $derived(gardenShown());
  const fromBasket = (wanted: readonly string[] | undefined) =>
    wanted ? inBasket(garden, wanted) : null;

  /** Produce from the basket into the feeder or to the open wish: free, with the next batch. */
  function giveFromBasket(what: { kind: 'food'; food: FeederFood } | { kind: 'gift' }) {
    if (what.kind === 'food') {
      const produce = fromBasket(what.food.produce);
      if (!produce || feeder.food) return;
      changeGarden(data.grade, 'basket-feeder', { food: what.food.id });
      message = {
        kind: 'right',
        text: `Z košíku do krmítka: ${PRODUCE[produce as keyof typeof PRODUCE]?.emoji ?? '🧺'} Kdo přijde po další hře? 👀`,
      };
      return;
    }
    const open = wishes.open && getWish(wishes.open.id);
    if (!open || !fromBasket(open.gift.produce)) return;
    changeGarden(data.grade, 'basket-gift', { wish: open.id });
    message = { kind: 'right', text: 'Dárek z košíku! Nová nálepka v albu 📒' };
  }
  const owned = $derived(account.wallet?.nest.owned ?? []);
  const balance = $derived(account.wallet?.acorns ?? 0);
  const stats = $derived(account.stats ?? { knownWords: 0, knownFacts: 0, games: 0, stickers: 0 });
  const today = localDayAt(Date.now(), deviceOffset());

  let message = $state<{ kind: 'right' | 'info'; text: string } | null>(null);
  let noted = false;
  // What came since this device last showed the feeder, once the wallet is the API's.
  $effect(() => {
    if (noted || !account.walletLoaded) return;
    noted = true;
    message = arrivalText(nestNews(feeder, wishes, owned));
  });
  let confirming = $state<{ kind: 'food'; food: FeederFood } | { kind: 'gift' } | null>(null);
  let dialog = $state<HTMLDialogElement>();
  let busy = $state(false);

  const guest = $derived(visitorToday(feeder, today));
  const Guest = $derived(guest ? VISITOR_ART[guest] : null);
  const waiting = $derived(feeder.food ? getFeederFood(feeder.food) : undefined);
  const wish = $derived(wishes.open ? getWish(wishes.open.id) : undefined);
  const joy = $derived(joyToday(wishes, today));

  function arrivalText(news: NestNews | null): { kind: 'right' | 'info'; text: string } | null {
    if (!news) return null;
    const parts: string[] = [];
    if (news.arrived) parts.push(VISITORS[news.arrived].arrived);
    if (news.firstVisit || news.completed.length) parts.push('Nová nálepka v albu 📒');
    if (news.opened) parts.push(`${news.opened.who} má přání 💌`);
    return parts.length ? { kind: 'right', text: parts.join(' ') } : null;
  }

  function foodState(food: FeederFood) {
    if (!unlocked(food.unlock, stats)) return 'locked';
    if (feeder.food) return 'full';
    return balance < food.price ? 'short' : 'buy';
  }

  function ask(c: NonNullable<typeof confirming>) {
    message = null;
    confirming = c;
    dialog?.showModal();
  }

  function close() {
    dialog?.close();
    confirming = null;
  }

  const notNow = (result: ShopResult) =>
    result.ok
      ? null
      : {
          kind: 'info' as const,
          text:
            result.reason === 'short'
              ? 'Na to ještě nemáš dost žaludů.'
              : 'Teď to nejde, zkus to za chvilku.',
        };

  async function confirm() {
    const c = confirming;
    close();
    if (!c || busy) return;
    if (c.kind === 'gift' && !wishes.open) return;
    busy = true;
    const result =
      c.kind === 'food'
        ? await buy(data.grade, 'feeder', { food: c.food.id })
        : await buy(data.grade, 'gift', { wish: wishes.open!.id });
    busy = false;
    message = notNow(result) ?? {
      kind: 'right',
      text:
        c.kind === 'food'
          ? 'V krmítku je dobrota. Kdo přijde po další hře? 👀'
          : 'Nová nálepka v albu 📒',
    };
  }
</script>

<svelte:head>
  <title>Hravé učení: krmítko</title>
</svelte:head>

<div class="page" data-subject="world" data-testid="feeder">
  <header class="top">
    <a class="btn btn-secondary btn-sm" href={routes.nest(data.grade)} data-testid="feeder-back">
      ⬅ Zpět
    </a>
    <h1>Krmítko</h1>
    <span
      class="balance"
      data-testid="feeder-balance"
      data-balance={balance}
      aria-label="Máš {balance} žaludů"
    >
      🌰 {balance}
    </span>
  </header>
  <div class="message" aria-live="polite">
    {#if message}
      <Feedback kind={message.kind} text={message.text} testid="feeder-message" />
    {/if}
  </div>

  <div class="layout">
    <section class="scene glass" aria-labelledby="feeder-title">
      <svg viewBox="-150 -130 300 140" aria-hidden="true" focusable="false">
        <ellipse cx="0" cy="2" rx="150" ry="10" fill="var(--subject-tint)" />
        <g transform="translate(-50 0)"><Feeder food={feeder.food} /></g>
        {#if Guest}
          <g transform="translate(70 0) scale(1.2)" data-testid="feeder-guest-art"><Guest /></g>
        {/if}
      </svg>
      <h2 id="feeder-title" data-testid="feeder-guest" data-guest={guest ?? ''}>
        {#if guest}
          Dnes je u hnízda: {VISITORS[guest].name} {VISITORS[guest].emoji}
        {:else}
          Dnes tu zatím nikdo není
        {/if}
      </h2>
      <p class="note" data-testid="feeder-food" data-food={feeder.food ?? ''}>
        {#if waiting}
          V krmítku: {waiting.name.toLowerCase()}. Po další hře přijde {VISITORS[
            waiting.visitor
          ].name.toLowerCase()}.
        {:else}
          Krmítko je prázdné. Každá dobrota přiláká jiného kamaráda.
        {/if}
      </p>
    </section>

    <section aria-labelledby="feeder-foods-title">
      <h2 id="feeder-foods-title">Dobroty do krmítka</h2>
      <ul class="foods" data-testid="feeder-foods">
        {#each FEEDER_FOODS as food (food.id)}
          {@const s = foodState(food)}
          <li class="food glass" data-testid="feeder-food-{food.id}" data-state={s}>
            <span class="food-emoji" aria-hidden="true">{food.emoji}</span>
            <span class="name">{food.name}</span>
            <span class="who">
              <span class="who-picture"><VisitorPicture id={food.visitor} still /></span>
              {VISITORS[food.visitor].name}
            </span>
            <span class="price">{food.price}&nbsp;🌰</span>
            {#if !feeder.food && fromBasket(food.produce)}
              {@const produce = fromBasket(food.produce)!}
              <button
                class="btn btn-secondary btn-block"
                type="button"
                onclick={() => giveFromBasket({ kind: 'food', food })}
                data-testid="feeder-basket-{food.id}"
              >
                🧺 Z košíku {PRODUCE[produce as keyof typeof PRODUCE]?.emoji ?? ''}
              </button>
            {/if}
            {#if s === 'buy'}
              <button
                class="btn btn-primary btn-block"
                type="button"
                onclick={() => ask({ kind: 'food', food })}
                disabled={busy}
                data-testid="feeder-buy-{food.id}"
              >
                Do krmítka
              </button>
            {:else if s === 'full'}
              <span class="note">Krmítko je plné</span>
            {:else if s === 'short'}
              <span class="note">Ještě nasbírej {food.price - balance}&nbsp;🌰</span>
            {:else}
              <span class="note">🔒 {unlockText(food.unlock)}</span>
            {/if}
          </li>
        {/each}
      </ul>
    </section>

    <section
      class="wish glass"
      aria-labelledby="feeder-wish-title"
      data-testid="feeder-wish"
      data-wish={wish?.id ?? ''}
    >
      <h2 id="feeder-wish-title">💌 Přání kamarádů</h2>
      {#if wish}
        <p class="wish-text"><span aria-hidden="true">{wish.whoEmoji}</span> {wish.text}</p>
        {#if fromBasket(wish.gift.produce)}
          <button
            class="btn btn-primary"
            type="button"
            onclick={() => giveFromBasket({ kind: 'gift' })}
            data-testid="feeder-gift-basket"
          >
            🧺 Darovat z košíku
          </button>
        {/if}
        {#if balance >= wish.gift.price}
          <button
            class="btn btn-primary"
            type="button"
            onclick={() => ask({ kind: 'gift' })}
            disabled={busy}
            data-testid="feeder-gift"
          >
            {wish.gift.emoji} Darovat {wish.gift.accusative} za {wish.gift.price}&nbsp;🌰
          </button>
        {:else}
          <p class="note" data-testid="feeder-gift-short">
            {wish.gift.emoji}
            {wish.gift.name} za {wish.gift.price}&nbsp;🌰. Ještě nasbírej
            {wish.gift.price - balance}&nbsp;🌰, přání počká.
          </p>
        {/if}
      {:else if joy}
        <p class="wish-text" data-testid="feeder-joy">{joy.whoEmoji} {joy.joy} 💛</p>
      {:else}
        <p class="note">Kamarádi teď nic nepotřebují. Až si zahraješ, možná si o něco řeknou 🌱</p>
      {/if}
    </section>

    <section class="sets glass" aria-labelledby="feeder-sets-title">
      <h2 id="feeder-sets-title">🧩 Sbírky z obchodu</h2>
      <ul>
        {#each SETS as set (set.id)}
          {@const n = ownedOf(set, owned)}
          {@const done = isComplete(set, owned)}
          <li data-testid="feeder-set-{set.id}" data-done={done}>
            <span class="set-name">{set.emoji} {set.name}</span>
            <!-- Never a zero: a count only once something of the set is owned. -->
            {#if n > 0}
              <span class="set-count">{done ? 'Hotovo ✓' : `${n} z ${set.items.length}`}</span>
            {/if}
            <span class="set-items">{set.items.map((id) => getItem(id)?.name).join(', ')}</span>
          </li>
        {/each}
      </ul>
      <a
        class="btn btn-secondary btn-sm"
        href={routes.albumPage(data.grade, VISITS_PAGE)}
        data-testid="feeder-album"
      >
        📒 Návštěvy v albu
      </a>
    </section>
  </div>

  <dialog
    bind:this={dialog}
    class="confirm glass"
    aria-labelledby="feeder-confirm-title"
    onclose={() => (confirming = null)}
    data-testid="feeder-confirm"
  >
    {#if confirming}
      <h2 id="feeder-confirm-title">
        {#if confirming.kind === 'food'}
          Dát do krmítka {confirming.food.accusative} za {confirming.food.price}&nbsp;🌰?
        {:else if wish}
          Darovat {wish.gift.accusative} za {wish.gift.price}&nbsp;🌰?
        {/if}
      </h2>
      <div class="actions">
        <button class="btn btn-secondary" type="button" onclick={close} data-testid="feeder-no">
          Ne
        </button>
        <button class="btn btn-primary" type="button" onclick={confirm} data-testid="feeder-yes">
          Ano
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
  }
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
  h2 {
    font-family: var(--font-display);
    font-size: var(--fs-lg);
    line-height: 1.2;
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
      grid-template-columns: minmax(0, 5fr) minmax(0, 6fr);
      align-items: start;
    }
  }
  .scene,
  .wish,
  .sets {
    padding: 12px 14px;
    border-radius: var(--radius-lg);
    text-align: center;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
  }
  .scene svg {
    display: block;
    width: 100%;
    max-width: 420px;
    height: auto;
    overflow: visible;
  }
  .foods {
    list-style: none;
    margin: 8px 0 0;
    padding: 0;
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
    gap: 8px;
  }
  .food {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    padding: 10px;
    border-radius: var(--radius-lg);
    text-align: center;
  }
  .food-emoji {
    font-size: 2rem;
    line-height: 1;
  }
  .name {
    font-family: var(--font-display);
    font-weight: 700;
  }
  .who {
    display: flex;
    align-items: center;
    gap: 4px;
    font-size: var(--fs-sm);
    font-weight: 700;
    color: var(--subject-ink);
  }
  .who-picture {
    display: block;
    width: 32px;
    height: 32px;
  }
  .price {
    font-weight: 800;
  }
  .food .note {
    min-height: 48px;
    display: flex;
    align-items: center;
  }
  .food .btn {
    margin-top: auto;
  }
  .wish-text {
    font-weight: 700;
    font-size: var(--fs-md);
  }
  .sets ul {
    list-style: none;
    margin: 0;
    padding: 0;
    width: 100%;
    display: flex;
    flex-direction: column;
    gap: 6px;
    text-align: left;
  }
  .sets li {
    display: grid;
    grid-template-columns: 1fr auto;
    gap: 0 8px;
  }
  .set-name {
    font-weight: 800;
  }
  .set-count {
    font-weight: 800;
    color: var(--subject-ink);
  }
  .set-items {
    grid-column: 1 / -1;
    font-size: var(--fs-sm);
    color: var(--text-light);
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
    .foods {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
</style>

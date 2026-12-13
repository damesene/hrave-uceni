<script lang="ts">
  import { untrack } from 'svelte';
  import type { PageProps } from './$types';
  import Feedback from '#lib/components/Feedback.svelte';
  import { VISITOR_ART } from '#lib/garden/art.js';
  import Feeder from '#lib/garden/art/Feeder.svelte';
  import VisitorPicture from '#lib/garden/art/VisitorPicture.svelte';
  import { feederPurchase, giftPurchase, purchase } from '#lib/garden/purchases.js';
  import { getItem, unlocked, unlockText } from '#lib/nest/catalogue.js';
  import { VISITS_PAGE } from '#lib/nest/album.js';
  import {
    FEEDER_FOODS,
    getFeederFood,
    visitorToday,
    VISITORS,
    type FeederFood,
    type FeederState,
  } from '#lib/nest/feeder.js';
  import { ownedOf, SETS, type SetsState } from '#lib/nest/sets.js';
  import { getWish, joyToday, type WishState } from '#lib/nest/wishes.js';
  import { routes } from '#lib/routes.js';
  import {
    learnStats,
    openYard,
    progressReady,
    saveFeeder,
    saveWishes,
    yardAsStored,
    type NestYard,
  } from '#lib/state/garden.js';
  import { gradeProgress } from '#lib/state/shown-progress.js';

  /**
   * The feeder and the friends (accounts plan, F6b): food in the feeder
   * brings its own visitor with the next game (never by chance), who stays
   * that day; a friend's wish now and then, fulfilled with a small gift;
   * sets of nest things. Everything here is wanted, never needed.
   */
  let { data }: PageProps = $props();

  // svelte-ignore state_referenced_locally
  const wallet = data.wallet;
  // Before the games are counted (until the progress is loaded): as stored.
  const stored = yardAsStored();
  let feeder = $state<FeederState>(stored.feeder);
  let wishes = $state<WishState>(stored.wishes);
  let sets = $state<SetsState>(stored.sets);
  // svelte-ignore state_referenced_locally
  let balance = $state(data.balance);
  // svelte-ignore state_referenced_locally
  const stats = learnStats(gradeProgress(data.grade), Date.now());
  const now = Date.now();

  let message = $state<{ kind: 'right' | 'info'; text: string } | null>(null);
  let synced = false;
  // The games since the last visit, counted once the progress is loaded.
  $effect(() => {
    if (synced || !progressReady()) return;
    synced = true;
    const yard = untrack(() => openYard(data.owned, Date.now()));
    feeder = yard.feeder;
    wishes = yard.wishes;
    sets = yard.sets;
    message = arrivalText(yard);
  });
  let confirming = $state<{ kind: 'food'; food: FeederFood } | { kind: 'gift' } | null>(null);
  let dialog = $state<HTMLDialogElement>();
  let busy = $state(false);

  const guest = $derived(visitorToday(feeder, now));
  const Guest = $derived(guest ? VISITOR_ART[guest] : null);
  const waiting = $derived(feeder.food ? getFeederFood(feeder.food) : undefined);
  const wish = $derived(wishes.open ? getWish(wishes.open.id) : undefined);
  const joy = $derived(joyToday(wishes, now));

  function arrivalText(yard: NestYard): { kind: 'right' | 'info'; text: string } | null {
    const parts: string[] = [];
    if (yard.arrived) parts.push(VISITORS[yard.arrived].arrived);
    if (yard.firstVisit || yard.completed.length) parts.push('Nová nálepka v albu 📒');
    if (yard.opened) parts.push(`${yard.opened.who} má přání 💌`);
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

  async function confirm() {
    const c = confirming;
    close();
    if (!c || busy) return;
    busy = true;
    if (c.kind === 'food') {
      const r = await purchase(
        feederPurchase,
        feeder,
        { food: c.food.id, stats },
        wallet,
        Date.now(),
      );
      busy = false;
      if (r.ok) {
        feeder = r.state;
        saveFeeder(r.state);
        balance = r.balance;
        message = { kind: 'right', text: 'V krmítku je dobrota. Kdo přijde po další hře? 👀' };
      } else message = { kind: 'info', text: 'Tohle teď nejde.' };
      return;
    }
    if (!wishes.open) return;
    const r = await purchase(giftPurchase, wishes, { wish: wishes.open.id }, wallet, Date.now());
    busy = false;
    if (r.ok) {
      wishes = r.state;
      saveWishes(r.state);
      balance = r.balance;
      message = { kind: 'right', text: 'Nová nálepka v albu 📒' };
    } else message = { kind: 'info', text: 'Tohle teď nejde.' };
  }
</script>

<svelte:head>
  <title>Hravé učení: krmítko</title>
</svelte:head>

<div class="page" data-subject="world" data-testid="feeder">
  <header class="top">
    <a class="btn btn-secondary btn-sm" href={routes.garden(data.grade)} data-testid="feeder-back">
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
  {#if wallet.demo}
    <p class="demo">Ukázka: žaludy jen na zkoušku</p>
  {/if}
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
          {@const n = ownedOf(set, data.owned)}
          <li data-testid="feeder-set-{set.id}" data-done={sets.completed.includes(set.id)}>
            <span class="set-name">{set.emoji} {set.name}</span>
            {#if sets.completed.includes(set.id) || n > 0}
              <span class="set-count">
                {sets.completed.includes(set.id) ? 'Hotovo ✓' : `${n} z ${set.items.length}`}
              </span>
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

<script lang="ts">
  import Acorn from '#lib/components/Acorn.svelte';
  import AcornAmount from '#lib/components/AcornAmount.svelte';
  import AcornText from '#lib/components/AcornText.svelte';
  import Feedback from '#lib/components/Feedback.svelte';
  import { acornText, acorns } from '#lib/acorns.js';
  import { PARENT_ACORNS_MAX, PARENT_NOTE_MAX } from '#lib/economy/numbers.js';
  import { parentChange } from '#lib/economy/parent-acorns.js';
  import type { LedgerEntry } from '#lib/progress/files.js';
  import { localDay } from '#lib/progress/parent.js';

  /**
   * "Žaludy" (with the acorn) in the parent view (A19): the balance, a whole number to add
   * or take (digits only, no sign; taking is cut to the balance, as the API
   * does), an optional note, a confirm that says the new balance, then one
   * request (`onchange`). Below, the parent's earlier changes with their notes
   * (the child never sees a removal or a note).
   */
  interface Props {
    name: string;
    /** The acorns now (the account's wallet as shown); null before it came. */
    balance: number | null;
    /** The parent's changes in the loaded days, newest first. */
    lines: readonly LedgerEntry[];
    /** Sends the change; true when stored. */
    onchange: (delta: number, note: string) => Promise<boolean>;
  }

  let { name, balance, lines, onchange }: Props = $props();

  let amountText = $state('');
  let note = $state('');
  let confirming = $state<'add' | 'take' | null>(null);
  let saving = $state(false);
  let result = $state<'done' | 'failed' | null>(null);

  const amount = $derived(Math.min(Number(amountText) || 0, PARENT_ACORNS_MAX));
  const have = $derived(balance ?? 0);
  /** What a removal really takes: never more than there is. */
  const taken = $derived(-parentChange(have, -amount));
  const delta = $derived(confirming === 'take' ? -taken : amount);

  function typed(event: Event & { currentTarget: HTMLInputElement }) {
    const digits = event.currentTarget.value.replace(/\D/g, '').replace(/^0+/, '');
    const capped = digits ? String(Math.min(Number(digits), PARENT_ACORNS_MAX)) : '';
    amountText = capped;
    // The field shows what is kept (a sign or a letter never stays).
    event.currentTarget.value = capped;
    confirming = null;
    result = null;
  }

  async function confirm() {
    if (!confirming || saving || delta === 0) return;
    saving = true;
    const ok = await onchange(delta, note);
    saving = false;
    result = ok ? 'done' : 'failed';
    if (ok) {
      amountText = '';
      note = '';
      confirming = null;
    }
  }

  const question = $derived(
    confirming === 'add'
      ? acornText`Přidat ${acorns(amount)}? ${name} bude mít ${acorns(have + amount)}.`
      : acornText`Ubrat ${acorns(taken)}? ${name} bude mít ${acorns(have - taken)}.`,
  );
  const dayLabel = (at: string) => {
    const day = localDay(Date.parse(at));
    return `${Number(day.slice(8))}. ${Number(day.slice(5, 7))}.`;
  };
</script>

<section class="acorns glass no-print" data-testid="parent-acorns">
  <h3><Acorn size="1.1em" /> Žaludy</h3>
  <p class="balance" data-testid="parent-acorns-balance">
    {#if balance === null}
      Žaludy se ještě načítají.
    {:else}
      Teď má <strong><AcornAmount n={balance} /></strong>
    {/if}
  </p>
  <div class="fields">
    <label class="field amount">
      <span>Kolik</span>
      <input
        type="text"
        inputmode="numeric"
        pattern="[0-9]*"
        autocomplete="off"
        value={amountText}
        oninput={typed}
        disabled={saving}
        data-testid="parent-acorns-amount"
      />
    </label>
    <label class="field note">
      <span>Poznámka (nepovinná)</span>
      <input
        type="text"
        maxlength={PARENT_NOTE_MAX}
        autocomplete="off"
        bind:value={note}
        oninput={() => (result = null)}
        disabled={saving}
        data-testid="parent-acorns-note"
      />
    </label>
  </div>
  {#if confirming}
    <div class="ask" data-testid="parent-acorns-confirm">
      <span><AcornText text={question} /></span>
      <span class="buttons">
        <button
          class="btn btn-primary btn-sm"
          onclick={confirm}
          disabled={saving}
          data-testid="parent-acorns-yes"
        >
          {confirming === 'add' ? 'Ano, přidat' : 'Ano, ubrat'}
        </button>
        <button
          class="btn btn-quiet btn-sm"
          onclick={() => (confirming = null)}
          disabled={saving}
          data-testid="parent-acorns-no"
        >
          Zpět
        </button>
      </span>
    </div>
  {:else}
    <div class="buttons">
      <button
        class="btn btn-secondary btn-sm"
        disabled={amount === 0 || balance === null}
        onclick={() => ((confirming = 'add'), (result = null))}
        data-testid="parent-acorns-add"
      >
        Přidat
      </button>
      <button
        class="btn btn-secondary btn-sm"
        disabled={amount === 0 || have === 0}
        onclick={() => ((confirming = 'take'), (result = null))}
        data-testid="parent-acorns-take"
      >
        Ubrat
      </button>
    </div>
  {/if}
  {#if result === 'done'}
    <Feedback kind="info" text="Uloženo." testid="parent-acorns-done" />
  {:else if result === 'failed'}
    <p class="failed" data-testid="parent-acorns-failed">
      Teď se to nepodařilo uložit. Zkuste to znovu.
    </p>
  {/if}
  <p class="hint">Přidané žaludy dítě uvidí jednou na „Můj pokrok“, ubrané ani poznámku ne.</p>
  {#if lines.length}
    <ol class="lines" aria-label="Dřívější změny" data-testid="parent-acorns-lines">
      {#each lines.slice(0, 5) as line (line.p ?? line.at)}
        <li data-testid="parent-acorns-line">
          <span class="day">{dayLabel(line.at)}</span>
          <span class="n"><AcornAmount n={Math.abs(line.n)} sign={line.n > 0 ? '+' : '−'} /></span>
          {#if line.note}<span class="what">{line.note}</span>{/if}
        </li>
      {/each}
    </ol>
  {/if}
</section>

<style>
  .acorns {
    border-radius: var(--radius-lg);
    padding: 12px 14px;
    display: flex;
    flex-direction: column;
    gap: 8px;
    color: var(--text);
  }
  h3 {
    font-family: var(--font-display);
    font-size: var(--fs-lg);
    line-height: 1.2;
  }
  .balance {
    font-weight: 700;
  }
  .fields {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 12px;
  }
  .field {
    display: grid;
    gap: 2px;
    font-size: var(--fs-sm);
    font-weight: 700;
    color: var(--text-light);
  }
  .amount {
    width: 96px;
  }
  .note {
    flex: 1 1 200px;
  }
  input {
    min-height: 44px;
    padding: 0 10px;
    border: 2px solid var(--border-strong);
    border-radius: var(--radius-md);
    background: var(--card-solid);
    color: var(--text);
    font: inherit;
    font-size: var(--fs-md);
    font-weight: 700;
    width: 100%;
  }
  .ask {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 6px 10px;
    font-weight: 800;
  }
  .buttons {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .failed {
    font-weight: 700;
    color: var(--text);
  }
  .hint {
    font-size: var(--fs-sm);
    color: var(--text-light);
    font-weight: 600;
  }
  .lines {
    list-style: none;
    display: grid;
    gap: 2px;
    font-size: var(--fs-sm);
  }
  .lines li {
    display: flex;
    flex-wrap: wrap;
    gap: 0 10px;
  }
  .day {
    color: var(--text-light);
    font-weight: 700;
    min-width: 44px;
  }
  .n {
    font-weight: 800;
  }
  .what {
    overflow-wrap: anywhere;
  }
</style>

<script lang="ts">
  import Feedback from '#lib/components/Feedback.svelte';
  import NumPad from '#lib/components/NumPad.svelte';
  import { gameKeys } from '#lib/keys.js';

  /**
   * The step before the parent view (accounts plan, A5, F3): with a PIN, a
   * PIN pad (the games' NumPad, the keyboard's digits too); without one, a
   * plain "Pro rodiče" step with a button, and a line saying how the owner
   * sets a PIN. Reports the PIN (or none); the page asks the API.
   */
  interface Props {
    /** The account has a PIN. */
    pin: boolean;
    /** The child's name and login (the hint for the owner). */
    name: string;
    login: string;
    busy: boolean;
    /** Why the last try did not open the view. */
    message: string | null;
    onunlock: (pin?: string) => Promise<void>;
  }
  let { pin, name, login, busy, message, onunlock }: Props = $props();

  const LENGTH = 4;
  let digits = $state('');
  let gateEl = $state<HTMLElement>();

  async function submit() {
    if (busy || digits.length !== LENGTH) return;
    const entered = digits;
    await onunlock(entered);
    digits = '';
  }

  function digit(n: number) {
    if (busy || digits.length >= LENGTH) return;
    digits += String(n);
    if (digits.length === LENGTH) void submit();
  }

  function onkeydown(e: KeyboardEvent) {
    if (!pin) return;
    gameKeys(e, gateEl, {
      active: !busy,
      digit,
      clear: () => (digits = digits.slice(0, -1)),
      confirm: digits.length === LENGTH ? submit : undefined,
      enterFrom: 'game',
    });
  }
</script>

<svelte:window {onkeydown} />

<section class="gate glass" class:with-pin={pin} bind:this={gateEl} data-testid="parent-gate">
  <div class="text">
    <h2>Pro rodiče</h2>
    {#if pin}
      <p>Zadejte PIN rodiče.</p>
      <div
        class="dots"
        role="img"
        aria-label="Zadáno {digits.length} ze {LENGTH} číslic"
        data-testid="parent-pin-dots"
        data-count={digits.length}
      >
        {#each { length: LENGTH }, i (i)}
          <span class="dot" class:filled={i < digits.length}></span>
        {/each}
      </div>
    {:else}
      <p>
        Přehled pro rodiče: co {name} ještě nejde, kdy a kolik se hrálo a jaké byly odpovědi ve hrách.
      </p>
      <button
        class="btn btn-primary"
        onclick={() => onunlock()}
        disabled={busy}
        data-testid="parent-open"
      >
        Pokračovat
      </button>
      <p class="hint" data-testid="parent-no-pin">
        Přehled není zamčený. PIN nastaví správce příkazem
        <code>pnpm user:pin {login}</code>.
      </p>
    {/if}
    {#if message}
      <div class="message">
        <Feedback kind="info" text={message} testid="parent-gate-message" />
      </div>
    {/if}
  </div>
  {#if pin}
    <div class="pad">
      <NumPad
        ondigit={digit}
        onclear={() => (digits = digits.slice(0, -1))}
        onconfirm={submit}
        canConfirm={digits.length === LENGTH && !busy}
        disabled={busy}
        confirmName="Odemknout"
      />
    </div>
  {/if}
</section>

<style>
  .gate {
    border-radius: var(--radius-lg);
    padding: 16px;
    display: grid;
    gap: 14px;
    justify-items: center;
    text-align: center;
    color: var(--text);
    --key-height: 52px;
    --key-gap: 8px;
  }

  .text {
    display: grid;
    gap: 10px;
    justify-items: center;
  }

  h2 {
    font-family: var(--font-display);
    font-size: var(--fs-xl);
    line-height: 1.2;
  }

  p {
    font-size: var(--fs-sm);
    font-weight: 600;
    max-width: 34ch;
  }

  .hint {
    color: var(--text-light);
    font-weight: 600;
  }

  code {
    font-size: 0.95em;
    overflow-wrap: anywhere;
  }

  .dots {
    display: flex;
    gap: 14px;
    padding: 4px 0;
  }
  .dot {
    width: 18px;
    height: 18px;
    border-radius: 50%;
    border: 2px solid var(--border-strong);
  }
  /* A PIN digit typed: a full dot (no answer state, nothing judged). */
  .dot.filled {
    background: var(--text);
    border-width: 0;
  }

  .pad {
    width: 100%;
    max-width: 260px;
  }

  /* A phone on its side: the PIN pad beside the text, so both fit 390px of height. */
  @media (orientation: landscape) and (max-height: 500px) {
    .gate.with-pin {
      grid-template-columns: 1fr 240px;
      align-items: center;
    }
    .gate {
      --key-height: 44px;
      --key-gap: 6px;
    }
  }
</style>

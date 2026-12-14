<script lang="ts">
  import type { Snippet } from 'svelte';

  /**
   * Every dialog of the owl's world and the nest: a native modal `<dialog>` on
   * glass, centred under the header (56px) and never over it, always the same
   * width whatever it holds. The page's `<h2 id={labelledby}>` is its title,
   * centred with room for the ✕, which closes it from the top right corner;
   * Esc and a tap on the backdrop close it too. A decision puts its one
   * button (the verb) in `actions`, at the bottom; there is no "Zavřít".
   * Open and close it through `bind:this` (`open()`, `close()`); `onclose`
   * runs however it closed.
   */
  interface Props {
    /** The id of the page's `h2` inside. */
    labelledby: string;
    testid: string;
    /** The ✕'s test id. */
    closeTestid: string;
    onclose?: () => void;
    children: Snippet;
    /** The one action at the bottom (a confirm's verb). */
    actions?: Snippet;
  }

  let { labelledby, testid, closeTestid, onclose, children, actions }: Props = $props();
  let dialog = $state<HTMLDialogElement>();

  /** Focus on the dialog itself, so Tab goes to its first control and the ✕ comes last. */
  export function open() {
    if (!dialog || dialog.open) return;
    dialog.showModal();
    dialog.focus();
  }
  export function close() {
    dialog?.close();
  }

  /** A tap on the backdrop: the click lands on the dialog itself, outside its box. */
  function onclick(e: MouseEvent) {
    if (!dialog || e.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    const inside =
      e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    if (!inside) close();
  }
</script>

<dialog
  bind:this={dialog}
  class="sheet glass"
  tabindex="-1"
  aria-labelledby={labelledby}
  {onclick}
  onclose={() => onclose?.()}
  data-testid={testid}
>
  <div class="body">
    {@render children()}
    {#if actions}
      <div class="actions">{@render actions()}</div>
    {/if}
  </div>
  <button class="x" type="button" aria-label="Zavřít" onclick={close} data-testid={closeTestid}>
    <span aria-hidden="true">✕</span>
  </button>
</dialog>

<style>
  /* Centred in the window under the header (56px), never over it (a global reset drops the dialog's own auto margin). One width for every content. */
  .sheet {
    inset: calc(56px + 12px) 0 12px;
    margin: auto;
    width: min(100vw - 24px, 420px);
    max-width: none;
    max-height: calc(100svh - 56px - 24px);
    padding: 0;
    overflow: hidden;
    border-radius: var(--radius-lg);
    color: var(--text);
  }
  .sheet[open] {
    display: flex;
    flex-direction: column;
  }
  /* The dialog takes the focus only to hand it on: its controls show the ring. */
  .sheet:focus-visible {
    outline: none;
  }
  .sheet::backdrop {
    background: rgb(15 23 42 / 0.35);
  }
  .body {
    min-height: 0;
    overflow-y: auto;
    padding: 18px;
    text-align: center;
  }
  /* The title: centred, clear of the ✕ on both sides so it stays centred. */
  .body :global(h2) {
    margin: 0 0 12px;
    padding-inline: 44px;
    font-family: var(--font-display);
    font-size: var(--fs-xl);
    line-height: 1.25;
    text-align: center;
  }
  .actions {
    display: flex;
    justify-content: center;
    margin-top: 14px;
  }
  .actions :global(.btn) {
    min-width: 60%;
  }
  .x {
    position: absolute;
    top: 6px;
    right: 6px;
    display: grid;
    place-items: center;
    width: 48px;
    height: 48px;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: transparent;
    color: var(--text);
    font-size: 1.5rem;
    font-weight: 800;
    line-height: 1;
    cursor: pointer;
  }
  @media (hover: hover) and (pointer: fine) {
    .x:hover {
      background: var(--sunken);
    }
  }
  .x:focus-visible {
    outline: 3px solid var(--focus);
    outline-offset: -3px;
  }
</style>

<script lang="ts">
  /**
   * The fence piece beside a bed (owner, 2026-12-14: one look for what is not
   * open yet): the next column of an open bed, or a whole area not open, where
   * its bed will be. ➕ when it can be got, 🔒 when not yet; a tap says more.
   * The parent places it (`style`: left, top, width, height).
   */
  interface Props {
    sign: '➕' | '🔒';
    label: string;
    testid: string;
    /** `locked`, `buy` or `short` (e2e). */
    state: string;
    column?: number;
    /** Fence pieces side by side (a whole area not open: 3), the sign on the middle. */
    pieces?: number;
    style: string;
    onclick: () => void;
  }
  let { sign, label, testid, state, column, pieces = 1, style, onclick }: Props = $props();
</script>

<button
  type="button"
  class="fence"
  {style}
  aria-label={label}
  data-testid={testid}
  data-state={state}
  data-column={column}
  {onclick}
>
  <svg viewBox="0 0 {50 * pieces} 160" preserveAspectRatio="none" aria-hidden="true">
    <!-- the rails behind the pickets, so each picket reads whole on any ground -->
    <rect x="0" y="52" width={50 * pieces} height="9" fill="#c08a4b" />
    <rect x="0" y="118" width={50 * pieces} height="9" fill="#c08a4b" />
    {#each Array.from({ length: pieces }, (_, i) => i * 50) as x (x)}
      <path
        d="M{x + 6} 160V24l6-10 6 10v136M{x + 32} 160V24l6-10 6 10v136"
        fill="#e7c9a0"
        stroke="#a16207"
        stroke-width="2"
      />
    {/each}
  </svg>
  <span class="sign" aria-hidden="true">{sign}</span>
</button>

<style>
  .fence {
    position: absolute;
    padding: 0;
    border: 0;
    background: none;
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
  }
  .fence svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }
  .sign {
    position: absolute;
    top: 34%;
    left: 50%;
    transform: translateX(-50%);
    display: grid;
    place-items: center;
    width: 40px;
    height: 40px;
    border-radius: 50%;
    background: #fef3c7;
    border: 3px solid #a16207;
    font-size: 20px;
  }
  .fence:focus-visible {
    outline: 3px solid var(--focus);
    outline-offset: 2px;
  }
</style>
